from pathlib import Path

from broadcast.alerts import (
    alert_send_problems,
    handle_session_status,
    run_health,
    state_path_for,
)
from broadcast.send import SendReport
from broadcast.webhook import handle_event
from tests.fakes import FakeTelegram, FakeWaha


def test_session_failed_alerts_once(tmp_path):
    database = tmp_path / "broadcast.db"
    database.write_text("", encoding="utf-8")
    state = state_path_for(database)
    telegram = FakeTelegram()
    first = handle_session_status(telegram, state, "FAILED")
    second = handle_session_status(telegram, state, "FAILED")
    assert first == "alert_bad"
    assert second == "unchanged"
    assert len(telegram.messages) == 1
    assert "FAILED" in telegram.messages[0]


def test_session_recovery_alerts(tmp_path):
    database = tmp_path / "broadcast.db"
    database.write_text("", encoding="utf-8")
    state = state_path_for(database)
    telegram = FakeTelegram()
    handle_session_status(telegram, state, "FAILED")
    recovered = handle_session_status(telegram, state, "WORKING")
    assert recovered == "alert_recovered"
    assert any("WORKING" in msg for msg in telegram.messages)


def test_webhook_session_status_event(tmp_path):
    database = tmp_path / "broadcast.db"
    telegram = FakeTelegram()
    event = {
        "event": "session.status",
        "session": "default",
        "payload": {"status": "FAILED"},
    }
    result = handle_event(
        database,
        event,
        phrases=[],
        client=FakeWaha(),
        telegram=telegram,
        session_name="default",
    )
    assert result.action == "alert_bad"
    assert "FAILED" in telegram.messages[0]


def test_send_alert_only_on_problems():
    telegram = FakeTelegram()
    clean = SendReport(accepted=2)
    bad = SendReport(accepted=1, needs_review=1, failed=1)
    assert alert_send_problems(telegram, "camp-1", clean) is False
    assert telegram.messages == []
    assert alert_send_problems(telegram, "camp-1", bad) is True
    assert "needs_review=1" in telegram.messages[0]
    assert "failed=1" in telegram.messages[0]


class _HealthWaha(FakeWaha):
    def __init__(self, *, ping_ok=True, status="WORKING"):
        super().__init__()
        self.ping_ok = ping_ok
        self.status = status

    def ping(self) -> bool:
        if not self.ping_ok:
            raise ConnectionError("down")
        return True

    def get_session(self):
        return {"name": "default", "status": self.status}


def test_health_dedupes_alerts(tmp_path):
    state = tmp_path / "alert_state.json"
    telegram = FakeTelegram()
    client = _HealthWaha(ping_ok=False)
    code1, summary1 = run_health(client, telegram, state)
    code2, summary2 = run_health(client, telegram, state)
    assert code1 == 1
    assert code2 == 1
    assert "down" in summary1
    assert len(telegram.messages) == 1
    ok = _HealthWaha(ping_ok=True, status="WORKING")
    code3, summary3 = run_health(ok, telegram, state)
    assert code3 == 0
    assert "WORKING" in summary3
    assert len(telegram.messages) == 2
