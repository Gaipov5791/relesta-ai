"""Клиент WAHA. Наружу порты не открывает: ходит по адресу внутри Docker-сети."""

from __future__ import annotations

import requests

WEBHOOK_HEADER = "X-Webhook-Secret"
WEBHOOK_EVENTS = ["message", "message.ack", "session.status"]


class WahaAmbiguous(Exception):
    """Таймаут, обрыв или 5xx: неизвестно, принял ли WAHA сообщение."""


class WahaRejected(Exception):
    """Явная ошибка запроса. Повторить отправку можно."""


def extract_message_id(payload: object) -> str | None:
    if not isinstance(payload, dict):
        return None
    raw = payload.get("id")
    if isinstance(raw, str) and raw.strip():
        return raw.strip()
    if isinstance(raw, int) and not isinstance(raw, bool):
        return str(raw)
    if isinstance(raw, dict):
        serial = raw.get("_serialized")
        if isinstance(serial, str) and serial.strip():
            return serial.strip()
        inner = raw.get("id")
        if isinstance(inner, str) and inner.strip():
            return inner.strip()
    return None


def session_body(name: str, webhook_url: str, secret: str, *, start: bool) -> dict:
    return {
        "name": name,
        "start": start,
        "config": {
            "webhooks": [
                {
                    "url": webhook_url,
                    "events": list(WEBHOOK_EVENTS),
                    "customHeaders": [{"name": WEBHOOK_HEADER, "value": secret}],
                }
            ]
        },
    }


def webhook_urls(session: dict | None) -> list[str]:
    if not session:
        return []
    hooks = (session.get("config") or {}).get("webhooks") or []
    return [hook.get("url", "") for hook in hooks if isinstance(hook, dict)]


class WahaClient:
    def __init__(self, base_url: str, api_key: str, session: str, timeout: float = 30) -> None:
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key
        self.session = session
        self.timeout = timeout
        self._http = requests.Session()

    def ping(self) -> bool:
        response = self._raw("GET", "/ping")
        return response.status_code == 200

    def get_session(self) -> dict | None:
        return self._json("GET", f"/api/sessions/{self.session}", allow_404=True)

    def create_session(self, body: dict) -> dict:
        return self._json("POST", "/api/sessions", json=body) or {}

    def update_session(self, config: dict) -> dict:
        return self._json("PUT", f"/api/sessions/{self.session}", json={"config": config}) or {}

    def start_session(self) -> dict:
        return self._json("POST", f"/api/sessions/{self.session}/start") or {}

    def restart_session(self) -> dict:
        return self._json("POST", f"/api/sessions/{self.session}/restart") or {}

    def qr_png(self) -> bytes:
        response = self._raw(
            "GET",
            f"/api/{self.session}/auth/qr",
            accept="image/png",
            params={"format": "image"},
        )
        if response.status_code >= 500:
            raise WahaAmbiguous(f"HTTP {response.status_code}")
        if response.status_code >= 400:
            raise WahaRejected(f"HTTP {response.status_code}")
        return response.content

    def qr_raw(self) -> dict:
        return self._json("GET", f"/api/{self.session}/auth/qr", params={"format": "raw"}) or {}

    def check_exists(self, phone: str) -> dict:
        return (
            self._json(
                "GET",
                "/api/contacts/check-exists",
                params={"phone": phone, "session": self.session},
            )
            or {}
        )

    def send_text(self, chat_id: str, text: str) -> dict:
        return (
            self._json(
                "POST",
                "/api/sendText",
                json={"session": self.session, "chatId": chat_id, "text": text},
            )
            or {}
        )

    def resolve_lid(self, chat_id: str) -> dict:
        lid = chat_id.split("@", 1)[0]
        return self._json("GET", f"/api/{self.session}/lids/{lid}") or {}

    def _json(self, method: str, path: str, *, json: dict | None = None, params: dict | None = None, allow_404: bool = False):
        try:
            response = self._raw(method, path, json=json, params=params)
        except WahaAmbiguous:
            raise
        except WahaRejected:
            raise
        if response.status_code == 404 and allow_404:
            return None
        self._raise_for_status(response)
        if not response.content:
            return {}
        try:
            return response.json()
        except ValueError as exc:
            raise WahaAmbiguous("WAHA вернул не JSON") from exc

    def _raw(
        self,
        method: str,
        path: str,
        *,
        json: dict | None = None,
        params: dict | None = None,
        accept: str = "application/json",
    ) -> requests.Response:
        headers = {"X-Api-Key": self.api_key, "Accept": accept}
        try:
            return self._http.request(
                method,
                f"{self.base_url}{path}",
                headers=headers,
                json=json,
                params=params,
                timeout=(5, self.timeout),
            )
        except (requests.Timeout, requests.ConnectionError) as exc:
            raise WahaAmbiguous(exc.__class__.__name__) from exc

    def _raise_for_status(self, response: requests.Response) -> None:
        if response.status_code >= 500:
            raise WahaAmbiguous(f"HTTP {response.status_code}")
        if response.status_code >= 400:
            raise WahaRejected(f"HTTP {response.status_code}")
