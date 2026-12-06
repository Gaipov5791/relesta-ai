import threading
import time

from broadcast.telegram import TelegramError
from broadcast.waha import WahaAmbiguous, WahaRejected


class FakeWaha:
    def __init__(self, delay: float = 0) -> None:
        self.delay = delay
        self.attempts = 0
        self.sent: list[dict] = []
        self.exists: dict[str, dict] = {}
        self.lids: dict[str, dict] = {}
        self.failure: str | None = None
        self.failures_left = 0
        self.session_status = "WORKING"
        self._lock = threading.Lock()

    def get_session(self) -> dict:
        return {"name": "default", "status": self.session_status}

    def check_exists(self, phone: str) -> dict:
        if phone in self.exists:
            return self.exists[phone]
        return {"numberExists": True, "chatId": f"{phone}@c.us", "pn": f"{phone}@c.us"}

    def send_text(self, chat_id: str, text: str) -> dict:
        if self.delay:
            time.sleep(self.delay)
        with self._lock:
            self.attempts += 1
            attempt = self.attempts
            if self.failures_left > 0:
                self.failures_left -= 1
                failure = self.failure
            else:
                failure = None
            if failure is None:
                self.sent.append({"chatId": chat_id, "text": text})
        if failure == "timeout":
            raise WahaAmbiguous("timeout")
        if failure == "server":
            raise WahaAmbiguous("HTTP 503")
        if failure == "client":
            raise WahaRejected("HTTP 422")
        return {"id": f"true_{chat_id}_{attempt}"}

    def resolve_lid(self, chat_id: str) -> dict:
        return self.lids.get(chat_id, {"lid": chat_id, "pn": None})


class FakeTelegram:
    def __init__(self, fail: bool = False) -> None:
        self.fail = fail
        self.messages: list[str] = []

    def send(self, text: str) -> None:
        self.messages.append(text)
        if self.fail:
            raise TelegramError("down")
