import http.client
import json
import threading
from http.server import ThreadingHTTPServer
from pathlib import Path

from broadcast.db import (
    claim_send,
    connect,
    delivery_row,
    finish_send,
    save_campaign,
    unresolved_lids,
)
from broadcast.phrases import classify_reply, load_phrases
from broadcast.send import send_campaign
from broadcast.waha import WEBHOOK_HEADER
from broadcast.webhook import handle_event, make_handler
from tests.fakes import FakeTelegram, FakeWaha

PHRASES = load_phrases(Path(__file__).resolve().parents[1] / "phrases" / "replies.txt")
PHONE = "971501234567"
OTHER = "971501111111"


def test_phrase_file_classifies_short_replies():
    assert classify_reply("Yes", PHRASES) == "yes"
    assert classify_reply("Yes please", PHRASES) == "yes"
    assert classify_reply("Stop", PHRASES) == "stop"
    assert classify_reply("No thanks", PHRASES) == "no"
    assert classify_reply("Please unsubscribe me", PHRASES) == "stop"
    assert classify_reply("know", PHRASES) == "other"


def _accepted(database, campaign_id, phone, name, chat_id, message_id):
    conn = connect(database)
    try:
        save_campaign(conn, campaign_id, [(phone, name)])
        claim_send(conn, campaign_id, phone)
        finish_send(
            conn,
            campaign_id,
            phone,
            status="accepted",
            chat_id=chat_id,
            message_id=message_id,
        )
    finally:
        conn.close()


def _event(body, chat_id, message_id="in-1", event="message"):
    return {
        "event": event,
        "session": "default",
        "payload": {
            "id": message_id,
            "chatId": chat_id,
            "from": chat_id,
            "body": body,
            "fromMe": False,
        },
    }


def test_yes_from_recipient_is_forwarded_once(tmp_path):
    database = tmp_path / "broadcast.db"
    _accepted(database, "camp", PHONE, "Amina Karim", f"{PHONE}@c.us", "out-1")
    telegram = FakeTelegram()
    first = handle_event(
        database,
        _event("Yes", f"{PHONE}@c.us"),
        phrases=PHRASES,
        client=FakeWaha(),
        telegram=telegram,
        session_name="default",
    )
    second = handle_event(
        database,
        _event("Yes", f"{PHONE}@c.us"),
        phrases=PHRASES,
        client=FakeWaha(),
        telegram=telegram,
        session_name="default",
    )
    assert first.action == "telegram_sent"
    assert second.action == "duplicate"
    assert len(telegram.messages) == 1
    assert "camp" in telegram.messages[0]
    assert "Amina Karim" in telegram.messages[0]
    assert PHONE in telegram.messages[0]


def test_yes_replay_does_not_retry_failed_telegram(tmp_path):
    database = tmp_path / "broadcast.db"
    _accepted(database, "camp", PHONE, "Amina Karim", f"{PHONE}@c.us", "out-1")
    telegram = FakeTelegram(fail=True)
    first = handle_event(
        database,
        _event("Yes", f"{PHONE}@c.us", "in-9"),
        phrases=PHRASES,
        client=FakeWaha(),
        telegram=telegram,
        session_name="default",
    )
    second = handle_event(
        database,
        _event("Yes", f"{PHONE}@c.us", "in-9"),
        phrases=PHRASES,
        client=FakeWaha(),
        telegram=telegram,
        session_name="default",
    )
    assert first.action == "telegram_pending"
    assert second.action == "duplicate"
    assert len(telegram.messages) == 1
    conn = connect(database)
    try:
        status = conn.execute(
            "SELECT telegram_status FROM inbound_messages WHERE waha_id = ?",
            ("in-9",),
        ).fetchone()["telegram_status"]
    finally:
        conn.close()
    assert status == "pending"


def test_yes_from_stranger_is_not_forwarded(tmp_path):
    database = tmp_path / "broadcast.db"
    telegram = FakeTelegram()
    result = handle_event(
        database,
        _event("Yes", f"{OTHER}@c.us"),
        phrases=PHRASES,
        client=FakeWaha(),
        telegram=telegram,
        session_name="default",
    )
    assert result.action == "yes"
    assert telegram.messages == []


def test_stop_with_unresolved_lid_pauses_the_next_send(tmp_path):
    database = tmp_path / "broadcast.db"
    conn = connect(database)
    try:
        save_campaign(conn, "camp", [(PHONE, "Amina Karim"), (OTHER, "Second")])
    finally:
        conn.close()
    client = FakeWaha()
    client.lids["555@lid"] = {"lid": "555@lid", "pn": None}
    result = handle_event(
        database,
        _event("Stop", "555@lid", "stop-1"),
        phrases=PHRASES,
        client=client,
        telegram=FakeTelegram(),
        session_name="default",
    )
    assert result.action == "stop"
    conn = connect(database)
    try:
        assert unresolved_lids(conn) == ["555@lid"]
    finally:
        conn.close()
    sender = FakeWaha()
    report = send_campaign(
        database,
        "camp",
        allowlist={PHONE, OTHER},
        template="Hello, {name}!",
        client=sender,
        delay_seconds=0,
    )
    assert report.paused is True
    assert sender.attempts == 0


def test_stop_lid_with_phone_blocks_only_that_number(tmp_path):
    database = tmp_path / "broadcast.db"
    conn = connect(database)
    try:
        save_campaign(conn, "second", [(PHONE, "Amina Karim"), (OTHER, "Second")])
    finally:
        conn.close()
    client = FakeWaha()
    client.lids["555@lid"] = {"lid": "555@lid", "pn": f"{OTHER}@c.us"}
    result = handle_event(
        database,
        _event("Unsubscribe", "555@lid", "stop-lid"),
        phrases=PHRASES,
        client=client,
        telegram=FakeTelegram(),
        session_name="default",
    )
    assert result.action == "stop"
    conn = connect(database)
    try:
        assert unresolved_lids(conn) == []
    finally:
        conn.close()
    sender = FakeWaha()
    report = send_campaign(
        database,
        "second",
        allowlist={PHONE, OTHER},
        template="Hello, {name}!",
        client=sender,
        delay_seconds=0,
    )
    assert report.paused is False
    assert report.accepted == 1
    assert report.skipped_stop == 1
    assert [item["chatId"] for item in sender.sent] == [f"{PHONE}@c.us"]


def test_stop_on_phone_blocks_the_next_campaign(tmp_path):
    database = tmp_path / "broadcast.db"
    conn = connect(database)
    try:
        save_campaign(conn, "first", [(OTHER, "Second")])
        claim_send(conn, "first", OTHER)
        finish_send(conn, "first", OTHER, status="accepted", chat_id=f"{OTHER}@c.us", message_id="out-2")
        save_campaign(conn, "second", [(PHONE, "Amina Karim"), (OTHER, "Second")])
    finally:
        conn.close()
    telegram = FakeTelegram()
    result = handle_event(
        database,
        _event("No thanks", f"{OTHER}@c.us", "stop-2"),
        phrases=PHRASES,
        client=FakeWaha(),
        telegram=telegram,
        session_name="default",
    )
    assert result.action == "telegram_sent"
    assert "Не актуально" in telegram.messages[0]
    assert OTHER in telegram.messages[0]
    sender = FakeWaha()
    report = send_campaign(
        database,
        "second",
        allowlist={PHONE, OTHER},
        template="Hello, {name}!",
        client=sender,
        delay_seconds=0,
    )
    assert report.accepted == 1
    assert report.skipped_stop == 1
    assert [item["chatId"] for item in sender.sent] == [f"{PHONE}@c.us"]


def test_other_reply_from_recipient_is_forwarded(tmp_path):
    database = tmp_path / "broadcast.db"
    _accepted(database, "camp", PHONE, "Amina Karim", f"{PHONE}@c.us", "out-1")
    telegram = FakeTelegram()
    result = handle_event(
        database,
        _event("When can we talk?", f"{PHONE}@c.us", "in-other"),
        phrases=PHRASES,
        client=FakeWaha(),
        telegram=telegram,
        session_name="default",
    )
    assert result.action == "telegram_sent"
    assert "Ответ" in telegram.messages[0]
    assert "When can we talk?" in telegram.messages[0]
    assert "Amina Karim" in telegram.messages[0]


def test_ack_marks_delivered_only_from_device(tmp_path):
    database = tmp_path / "broadcast.db"
    _accepted(database, "camp", PHONE, "Amina Karim", f"{PHONE}@c.us", "out-1")
    server = handle_event(
        database,
        {"event": "message.ack", "session": "default", "payload": {"id": "out-1", "ack": 1, "ackName": "SERVER"}},
        phrases=PHRASES,
        client=FakeWaha(),
        telegram=FakeTelegram(),
        session_name="default",
    )
    empty = handle_event(
        database,
        {"event": "message.ack", "session": "default", "payload": {"id": "", "ack": 3}},
        phrases=PHRASES,
        client=FakeWaha(),
        telegram=FakeTelegram(),
        session_name="default",
    )
    device = handle_event(
        database,
        {"event": "message.ack", "session": "default", "payload": {"id": "out-1", "ack": 2, "ackName": "DEVICE"}},
        phrases=PHRASES,
        client=FakeWaha(),
        telegram=FakeTelegram(),
        session_name="default",
    )
    assert server.action == "ack_pending"
    assert empty.action == "ignored_ack"
    assert device.action == "delivered"
    conn = connect(database)
    try:
        assert delivery_row(conn, "camp", PHONE)["status"] == "delivered"
    finally:
        conn.close()


def test_outgoing_and_groups_are_ignored(tmp_path):
    database = tmp_path / "broadcast.db"
    outgoing = {
        "event": "message",
        "session": "default",
        "payload": {"id": "me-1", "from": f"{PHONE}@c.us", "body": "Yes", "fromMe": True},
    }
    group = _event("Stop", "123@g.us", "group-1")
    assert handle_event(database, outgoing, phrases=PHRASES, client=FakeWaha(), telegram=FakeTelegram(), session_name="default").action == "ignored_outgoing"
    assert handle_event(database, group, phrases=PHRASES, client=FakeWaha(), telegram=FakeTelegram(), session_name="default").action == "ignored_group"
    conn = connect(database)
    try:
        count = conn.execute("SELECT COUNT(*) AS n FROM inbound_messages").fetchone()["n"]
    finally:
        conn.close()
    assert count == 0


def test_webhook_rejects_a_missing_secret(tmp_path):
    database = tmp_path / "broadcast.db"
    handler = make_handler(database, Path(__file__).resolve().parents[1] / "phrases" / "replies.txt", FakeWaha(), FakeTelegram(), "default", "supersecret")
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        port = server.server_address[1]
        body = json.dumps(_event("Yes", f"{PHONE}@c.us")).encode()
        refused = _post(port, body, {})
        accepted = _post(port, body, {WEBHOOK_HEADER: "supersecret"})
    finally:
        server.shutdown()
        server.server_close()
    assert refused == 401
    assert accepted == 200


def _post(port: int, body: bytes, headers: dict) -> int:
    connection = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
    try:
        connection.request(
            "POST",
            "/webhook",
            body=body,
            headers={"Content-Type": "application/json", "Content-Length": str(len(body)), **headers},
        )
        response = connection.getresponse()
        response.read()
        return response.status
    finally:
        connection.close()
