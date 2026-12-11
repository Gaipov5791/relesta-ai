"""Смена номера и привязка по коду: один код, без QR и повторных запросов во время ожидания."""

import pytest
import requests

from broadcast.alerts import load_state, save_state
from broadcast.db import (
    claim_send,
    connect,
    delivery_row,
    ensure_warmup,
    finish_send,
    get_warmup,
    reset_warmup,
    save_campaign,
)
from broadcast.phrases import classify_reply, load_phrases
from broadcast.session import SessionError, format_status, pair_by_code, release_number
from broadcast.telegram import TelegramClient, TelegramError
from broadcast.waha import WahaRejected, linked_phone
from broadcast.webhook import handle_event
from tests.fakes import FakeTelegram, FakeWaha
from tests.test_webhook import PHRASES, _event

PHONE = "33600000001"


class PairingWaha:
    """Сессия, которая становится WORKING после N опросов статуса."""

    def __init__(self, statuses, *, logout_error=None) -> None:
        self.statuses = list(statuses)
        self.codes: list[str] = []
        self.qr_calls = 0
        self.logouts = 0
        self.restarts = 0
        self.starts = 0
        self.logout_error = logout_error

    def get_session(self):
        status = self.statuses.pop(0) if len(self.statuses) > 1 else self.statuses[0]
        session = {"name": "default", "status": status}
        if status == "WORKING":
            session["me"] = {"id": f"{PHONE}@c.us", "pushName": "Andrei"}
        return session

    def request_code(self, phone):
        self.codes.append(phone)
        return "ABCD-EFGH"

    def qr_raw(self):
        self.qr_calls += 1
        return {"value": "qr"}

    def qr_png(self):
        self.qr_calls += 1
        return b"png"

    def logout_session(self):
        self.logouts += 1
        if self.logout_error:
            raise self.logout_error
        return {}

    def restart_session(self):
        self.restarts += 1
        return {}

    def start_session(self):
        self.starts += 1
        return {}


class Clock:
    def __init__(self) -> None:
        self.now = 0.0

    def __call__(self) -> float:
        return self.now

    def sleep(self, seconds: float) -> None:
        self.now += seconds


def test_code_is_requested_once_and_qr_is_not_touched():
    client = PairingWaha(["SCAN_QR_CODE", "SCAN_QR_CODE", "SCAN_QR_CODE", "WORKING"])
    clock = Clock()
    printed: list[str] = []
    session = pair_by_code(client, PHONE, sleep=clock.sleep, clock=clock, out=printed.append)
    assert session["status"] == "WORKING"
    assert client.codes == [PHONE]
    assert client.qr_calls == 0
    assert any("ABCD-EFGH" in line for line in printed)


def test_expired_code_is_not_silently_replaced():
    client = PairingWaha(["SCAN_QR_CODE"])
    clock = Clock()
    with pytest.raises(SessionError, match="истёк"):
        pair_by_code(client, PHONE, wait_seconds=10, pause=2, sleep=clock.sleep, clock=clock, out=lambda _l: None)
    assert client.codes == [PHONE]
    assert client.qr_calls == 0


def test_failed_status_stops_waiting_without_a_new_code():
    client = PairingWaha(["SCAN_QR_CODE", "FAILED"])
    clock = Clock()
    with pytest.raises(SessionError):
        pair_by_code(client, PHONE, sleep=clock.sleep, clock=clock, out=lambda _l: None)
    assert client.codes == [PHONE]


def test_relink_logs_out_and_restarts_a_failed_session():
    client = PairingWaha(["FAILED", "STARTING", "SCAN_QR_CODE"], logout_error=WahaRejected("HTTP 422"))
    session = release_number(client, sleep=lambda _s: None)
    assert client.logouts == 1
    assert client.restarts == 1
    assert session["status"] == "SCAN_QR_CODE"


def test_linked_phone_and_status_show_the_number():
    assert linked_phone({"me": {"id": "33600000001@c.us"}}) == PHONE
    assert linked_phone({"me": {"id": "33600000001:12@s.whatsapp.net"}}) == PHONE
    assert linked_phone({"status": "SCAN_QR_CODE"}) is None
    text = format_status({"name": "default", "status": "WORKING", "me": {"id": f"{PHONE}@c.us"}}, [])
    assert f"Номер: +{PHONE}" in text


def test_new_number_restarts_warmup(tmp_path):
    conn = connect(tmp_path / "b.db")
    try:
        ensure_warmup(conn, "2026-12-07", True)
        assert get_warmup(conn) is not None
        assert reset_warmup(conn) is True
        assert get_warmup(conn) is None
        assert reset_warmup(conn) is False
    finally:
        conn.close()


def test_status_updates_and_channels_are_not_replies(tmp_path):
    for chat in ("status@broadcast", "123@newsletter"):
        result = handle_event(
            tmp_path / "b.db",
            _event("No", chat, message_id=f"s-{chat}"),
            phrases=PHRASES,
            client=FakeWaha(),
            telegram=FakeTelegram(),
            session_name="default",
        )
        assert result.action == "ignored_group"
    conn = connect(tmp_path / "b.db")
    try:
        assert conn.execute("SELECT COUNT(*) FROM stop_list").fetchone()[0] == 0
        assert conn.execute("SELECT COUNT(*) FROM inbound_messages").fetchone()[0] == 0
    finally:
        conn.close()


def test_short_no_is_declined_but_no_inside_a_sentence_is_not():
    assert classify_reply("No", PHRASES) == "no"
    assert classify_reply("No.", PHRASES) == "no"
    assert classify_reply("Нет", PHRASES) == "no"
    assert classify_reply("Not interested", PHRASES) == "no"
    assert classify_reply("Stop", PHRASES) == "stop"
    assert classify_reply("Yes, no problem", PHRASES) == "yes"
    assert classify_reply("Да, а нет ли скидки?", PHRASES) == "yes"
    assert classify_reply("Is there no parking?", PHRASES) == "other"


def test_exact_marker_in_phrase_file(tmp_path):
    file = tmp_path / "p.txt"
    file.write_text("[stop]\n=no\nstop\n[yes]\nyes\n", encoding="utf-8")
    phrases = load_phrases(file)
    assert classify_reply("no", phrases) == "stop"
    assert classify_reply("no way", phrases) == "other"


def test_retry_after_failure_counts_on_the_retry_day(tmp_path):
    from datetime import datetime, timezone

    from broadcast.db import set_clock

    conn = connect(tmp_path / "b.db")
    try:
        save_campaign(conn, "c1", [("971501234567", "A")])
        set_clock(datetime(2026, 12, 1, 10, tzinfo=timezone.utc))
        claim_send(conn, "c1", "971501234567")
        finish_send(conn, "c1", "971501234567", status="failed", error="HTTP 422")
        set_clock(datetime(2026, 12, 2, 10, tzinfo=timezone.utc))
        assert claim_send(conn, "c1", "971501234567") == "send"
        row = delivery_row(conn, "c1", "971501234567")
        assert row["created_at"].startswith("2026-12-02")
    finally:
        set_clock(None)
        conn.close()


def test_alert_state_roundtrip_leaves_no_temp_files(tmp_path):
    path = tmp_path / "alert_state.json"
    save_state(path, {"health": "ok"})
    save_state(path, {"health": "down"})
    assert load_state(path) == {"health": "down"}
    assert [p.name for p in tmp_path.iterdir()] == ["alert_state.json"]


def test_telegram_transport_error_does_not_leak_token(monkeypatch):
    def boom(*_args, **_kwargs):
        raise requests.exceptions.ChunkedEncodingError("https://api.telegram.org/botSECRET-TOKEN/sendMessage")

    monkeypatch.setattr(requests, "post", boom)
    client = TelegramClient("SECRET-TOKEN", "1")
    with pytest.raises(TelegramError) as info:
        client.send("hi")
    assert "SECRET-TOKEN" not in str(info.value)


class CliWaha(PairingWaha):
    def __init__(self, *args, **kwargs) -> None:
        super().__init__(*args, **kwargs)
        self.session = "default"

    def ping(self):
        return True

    def update_session(self, config):
        return {}

    def create_session(self, body):
        return {}


def _cli_env(monkeypatch, tmp_path):
    monkeypatch.setenv("WAHA_API_KEY", "k" * 24)
    monkeypatch.setenv("WEBHOOK_SECRET", "s" * 24)
    monkeypatch.setenv("WEBHOOK_URL", "http://mailer:8080/webhook")
    monkeypatch.setenv("DATABASE_PATH", str(tmp_path / "b.db"))


def test_cli_relink_by_code_switches_number(monkeypatch, tmp_path, capsys):
    from broadcast import cli
    from broadcast import session as session_module

    fake = CliWaha(
        ["FAILED", "FAILED", "STARTING", "SCAN_QR_CODE", "SCAN_QR_CODE", "WORKING"],
        logout_error=WahaRejected("HTTP 422"),
    )
    fake.get_session_base = fake.get_session

    def with_hook():
        current = fake.get_session_base()
        current["config"] = {"webhooks": [{"url": "http://mailer:8080/webhook"}]}
        return current

    fake.get_session = with_hook
    monkeypatch.setattr(cli, "WahaClient", lambda *a, **k: fake)
    monkeypatch.setattr(session_module.time, "sleep", lambda _s: None)
    _cli_env(monkeypatch, tmp_path)
    code = cli.main(["session", "pair-code", "--phone", "+33 6 00 00 00 01", "--relink"])
    out = capsys.readouterr().out
    assert code == 0, out
    assert fake.logouts == 1
    assert fake.codes == [PHONE]
    assert "ABCD-EFGH" in out
    assert f"Номер: +{PHONE}" in out


def test_cli_pair_code_refuses_to_replace_a_working_number_without_relink(monkeypatch, tmp_path, capsys):
    from broadcast import cli

    class Other(CliWaha):
        def get_session(self):
            return {
                "name": "default",
                "status": "WORKING",
                "me": {"id": "996555000111@c.us"},
                "config": {"webhooks": [{"url": "http://mailer:8080/webhook"}]},
            }

    fake = Other(["WORKING"])
    monkeypatch.setattr(cli, "WahaClient", lambda *a, **k: fake)
    _cli_env(monkeypatch, tmp_path)
    code = cli.main(["session", "pair-code", "--phone", "+33600000001"])
    assert code == 1
    assert fake.codes == []
    assert fake.logouts == 0
    assert "--relink" in capsys.readouterr().out


def test_cli_send_refuses_when_session_is_not_working(monkeypatch, tmp_path, capsys):
    from broadcast import cli

    fake = CliWaha(["FAILED"])
    monkeypatch.setattr(cli, "WahaClient", lambda *a, **k: fake)
    _cli_env(monkeypatch, tmp_path)
    code = cli.main(["send", "--campaign", "nope"])
    assert code == 2
    assert "не WORKING" in capsys.readouterr().out


def test_stop_remove_lifts_only_that_number(tmp_path):
    from broadcast.db import add_stop, is_stopped, remove_stop

    conn = connect(tmp_path / "b.db")
    try:
        add_stop(conn, phone="375290000001", chat_id="10000000000001@lid", reason="stop")
        add_stop(conn, phone="971501111111", chat_id=None, reason="stop")
        assert remove_stop(conn, "375290000001") == 1
        assert not is_stopped(conn, "375290000001", "10000000000001@lid")
        assert is_stopped(conn, "971501111111", None)
        assert remove_stop(conn, "375290000001") == 0
    finally:
        conn.close()
