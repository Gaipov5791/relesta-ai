"""Без повторов между кампаниями, напоминания об откликах без ответа, автостоп при сбоях."""

from datetime import datetime, timedelta, timezone

from broadcast.db import claim_send, connect, finish_send, save_campaign, set_clock
from broadcast.remind import run_reminders
from broadcast.send import send_campaign
from broadcast.webhook import handle_event
from tests.fakes import FakeTelegram, FakeWaha
from tests.test_drip import TEMPLATE, _campaign, _tick
from tests.test_webhook import PHRASES, _accepted, _event

PHONE = "971501234567"
OTHER = "971501111111"
CHAT = f"{PHONE}@c.us"


def _reply(database, body, message_id, telegram=None):
    return handle_event(
        database, _event(body, CHAT, message_id), phrases=PHRASES, client=FakeWaha(),
        telegram=telegram or FakeTelegram(), session_name="default",
    )


def _outgoing(database, message_id, chat_id=CHAT):
    event = {
        "event": "message.any",
        "session": "default",
        "payload": {"id": message_id, "chatId": chat_id, "to": chat_id, "body": "Hi!", "fromMe": True},
    }
    return handle_event(
        database, event, phrases=PHRASES, client=FakeWaha(), telegram=FakeTelegram(), session_name="default"
    )


def _remind(database, telegram):
    return run_reminders(database, telegram, after_minutes=60, every_hours=24, max_count=3)


def test_send_skips_numbers_already_contacted_in_another_campaign(tmp_path):
    database = tmp_path / "b.db"
    _accepted(database, "old", PHONE, "Ravi", CHAT, "out-1")
    conn = connect(database)
    try:
        save_campaign(conn, "new", [(PHONE, "Ravi"), (OTHER, "Paul")])
    finally:
        conn.close()
    fake = FakeWaha()
    report = send_campaign(database, "new", allowlist={PHONE, OTHER}, template=TEMPLATE, client=fake)
    assert report.accepted == 1
    assert report.skipped_contacted == 1
    assert [m["chatId"] for m in fake.sent] == [f"{OTHER}@c.us"]
    again = send_campaign(database, "new", allowlist={PHONE}, template=TEMPLATE, client=fake, repeat=True)
    assert again.accepted == 1


def test_drip_skips_numbers_already_contacted_in_another_campaign(tmp_path):
    database = tmp_path / "b.db"
    _accepted(database, "old", PHONE, "Amina", CHAT, "out-1")
    _campaign(database)
    fake = FakeWaha()
    report = _tick(database, fake, datetime(2026, 12, 14, 6, 0, tzinfo=timezone.utc))
    assert report.action == "sent"
    assert report.sent_phone == OTHER


def test_reply_without_answer_is_reminded_until_operator_answers(tmp_path):
    database = tmp_path / "b.db"
    start = datetime(2026, 12, 14, 8, 0, tzinfo=timezone.utc)
    set_clock(start)
    try:
        _accepted(database, "camp", PHONE, "Ravi", CHAT, "out-1")
        _reply(database, "Yes, tell me more", "in-1")
        telegram = FakeTelegram()
        assert _remind(database, telegram).due == 0  # прошло меньше часа
        set_clock(start + timedelta(minutes=61))
        report = _remind(database, telegram)
        assert report.due == 1 and report.sent
        assert "Ravi" in telegram.messages[-1] and PHONE in telegram.messages[-1]
        assert _remind(database, telegram).due == 0  # повтор не раньше чем через сутки
        set_clock(start + timedelta(hours=26))
        assert _remind(database, telegram).due == 1
        # Копия нашей же рассылки не считается ответом.
        assert _outgoing(database, "out-1").action == "ignored_broadcast"
        set_clock(start + timedelta(hours=27))
        assert _outgoing(database, "manual-1").action == "answered"
        set_clock(start + timedelta(hours=60))
        assert _remind(database, telegram).due == 0
    finally:
        set_clock(None)


def test_stop_after_reply_cancels_reminders(tmp_path):
    database = tmp_path / "b.db"
    start = datetime(2026, 12, 14, 8, 0, tzinfo=timezone.utc)
    set_clock(start)
    try:
        _accepted(database, "camp", PHONE, "Ravi", CHAT, "out-1")
        _reply(database, "Maybe, what prices?", "in-1")
        _reply(database, "Stop", "in-2")
        set_clock(start + timedelta(hours=2))
        assert _remind(database, FakeTelegram()).due == 0
    finally:
        set_clock(None)


def test_reminders_stop_after_the_limit(tmp_path):
    database = tmp_path / "b.db"
    start = datetime(2026, 12, 14, 8, 0, tzinfo=timezone.utc)
    set_clock(start)
    try:
        _accepted(database, "camp", PHONE, "Ravi", CHAT, "out-1")
        _reply(database, "Yes", "in-1")
        telegram = FakeTelegram()
        sent = 0
        for day in range(1, 7):
            set_clock(start + timedelta(days=day))
            sent += _remind(database, telegram).due
        assert sent == 3
    finally:
        set_clock(None)


def test_drip_pauses_after_three_failed_sends_in_a_row(tmp_path):
    database = tmp_path / "b.db"
    contacts = [(f"97150000000{i}", f"P{i}") for i in range(5)]
    _campaign(database, contacts)
    conn = connect(database)
    try:
        for phone, _name in contacts[:3]:
            claim_send(conn, "camp", phone)
            finish_send(conn, "camp", phone, status="failed", error="HTTP 422")
    finally:
        conn.close()
    telegram = FakeTelegram()
    fake = FakeWaha()
    report = _tick(database, fake, datetime(2026, 12, 14, 6, 0, tzinfo=timezone.utc), telegram=telegram)
    assert report.action == "paused"
    assert "подряд" in report.detail
    assert fake.sent == []
    assert any("подряд" in text for text in telegram.messages)


def test_numbers_not_on_whatsapp_do_not_trigger_the_autostop(tmp_path):
    database = tmp_path / "b.db"
    contacts = [(f"97150000000{i}", f"P{i}") for i in range(5)]
    _campaign(database, contacts)
    conn = connect(database)
    try:
        for phone, _name in contacts[:3]:
            claim_send(conn, "camp", phone)
            finish_send(conn, "camp", phone, status="failed", error="not_on_whatsapp")
    finally:
        conn.close()
    report = _tick(database, FakeWaha(), datetime(2026, 12, 14, 6, 0, tzinfo=timezone.utc))
    assert report.action == "sent"
