from broadcast.session import ensure_session, pair_session
from broadcast.waha import WEBHOOK_EVENTS, WEBHOOK_HEADER

SECRET = "secret-qr-value-do-not-print"


class ScriptedQR:
    def __init__(self) -> None:
        self.calls = 0

    def get_session(self):
        self.calls += 1
        status = "SCAN_QR_CODE" if self.calls == 1 else "WORKING"
        return {
            "name": "default",
            "status": status,
            "config": {"webhooks": [{"url": "http://mailer:8080/webhook"}]},
        }

    def qr_png(self):
        return b"\x89PNG\r\n\x1a\nfake"

    def qr_raw(self):
        return {"value": SECRET}


class MemorySession:
    def __init__(self, current=None) -> None:
        self.session = "default"
        self.stored = current
        self.starts = 0
        self.updates = 0
        self.created = None

    def get_session(self):
        return self.stored

    def create_session(self, body):
        self.created = body
        self.stored = {"name": "default", "status": "STOPPED", "config": body["config"]}

    def start_session(self):
        self.starts += 1
        self.stored["status"] = "SCAN_QR_CODE"

    def update_session(self, config):
        self.updates += 1
        self.stored["config"] = config

    def restart_session(self):
        self.starts += 1


def test_qr_png_is_saved_and_raw_value_is_not_printed(tmp_path, capsys):
    destination = tmp_path / "qr.png"
    session = pair_session(ScriptedQR(), destination, pause=0, sleep=lambda _seconds: None)
    output = capsys.readouterr().out
    assert session["status"] == "WORKING"
    assert destination.read_bytes().startswith(b"\x89PNG")
    assert SECRET not in output
    assert "QR 1 из 6" in output


def test_missing_session_is_created_with_webhook_then_started():
    client = MemorySession()
    ensure_session(client, "http://mailer:8080/webhook", "webhook-secret")
    hook = client.created["config"]["webhooks"][0]
    assert client.starts == 1
    assert hook["url"] == "http://mailer:8080/webhook"
    assert hook["events"] == ["message", "message.any", "message.ack", "session.status"]
    assert hook["customHeaders"] == [{"name": WEBHOOK_HEADER, "value": "webhook-secret"}]
    assert client.created["start"] is False


def test_working_session_with_the_same_webhook_is_left_alone():
    client = MemorySession(
        {
            "name": "default",
            "status": "WORKING",
            "config": {"webhooks": [{"url": "http://mailer:8080/webhook", "events": list(WEBHOOK_EVENTS)}]},
        }
    )
    ensure_session(client, "http://mailer:8080/webhook", "webhook-secret")
    assert client.starts == 0
    assert client.updates == 0
    assert client.created is None


def test_old_webhook_without_message_any_is_updated():
    client = MemorySession(
        {
            "name": "default",
            "status": "WORKING",
            "config": {"webhooks": [{"url": "http://mailer:8080/webhook", "events": ["message", "message.ack"]}]},
        }
    )
    ensure_session(client, "http://mailer:8080/webhook", "webhook-secret")
    assert client.updates == 1
