"""Входящие message и message.ack. Повтор того же id не создаёт второе уведомление."""

from __future__ import annotations

import hmac
import json
import signal
import threading
from dataclasses import dataclass
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from broadcast.alerts import (
    handle_session_status,
    session_status_from_payload,
    state_path_for,
)
from broadcast.db import (
    add_stop,
    apply_ack,
    connect,
    is_our_message,
    mark_answered,
    mark_telegram_sent,
    match_recipient,
    record_inbound,
)
from broadcast.phones import phone_from_chat_id
from broadcast.phrases import classify_reply, load_phrases
from broadcast.telegram import TelegramError, format_inbound
from broadcast.waha import WEBHOOK_HEADER, WahaAmbiguous, WahaRejected

_MAX_BODY = 1_000_000
_ACK_NAMES = {"ERROR": -1, "PENDING": 0, "SERVER": 1, "DEVICE": 2, "READ": 3, "PLAYED": 4}
# Группы, статусы (status@broadcast), рассылки и каналы — не ответы на кампанию.
_NOT_A_CHAT = ("@g.us", "@broadcast", "@newsletter")


@dataclass
class HookResult:
    status: int
    action: str


def handle_event(database: str | Path, event: dict, *, phrases, client, telegram, session_name: str) -> HookResult:
    if not isinstance(event, dict):
        return HookResult(400, "bad_event")
    name = str(event.get("event") or "")
    incoming_session = event.get("session")
    if incoming_session and incoming_session != session_name:
        return HookResult(200, "ignored_session")
    payload = event.get("payload")
    if not isinstance(payload, dict):
        return HookResult(200, "ignored")
    if name == "message.ack":
        return _ack(database, payload)
    if name == "message.any":
        return _outgoing(database, payload)
    if name == "message":
        return _message(database, payload, phrases=phrases, client=client, telegram=telegram)
    if name == "session.status":
        return _session_status(database, payload, telegram=telegram)
    return HookResult(200, "ignored")


def _session_status(database: str | Path, payload: dict, *, telegram) -> HookResult:
    status = session_status_from_payload(payload)
    if not status:
        return HookResult(200, "ignored_status")
    action = handle_session_status(telegram, state_path_for(database), status)
    return HookResult(200, action)


def _ack(database: str | Path, payload: dict) -> HookResult:
    message_id = _message_id(payload)
    ack = _ack_value(payload)
    if not message_id or ack is None:
        return HookResult(200, "ignored_ack")
    conn = connect(database)
    try:
        updated = apply_ack(conn, message_id, ack)
    finally:
        conn.close()
    if updated:
        return HookResult(200, "delivered")
    return HookResult(200, "ack_recorded" if ack >= 2 else "ack_pending")


def _outgoing(database, payload: dict) -> HookResult:
    """Входящие уже пришли событием message. Здесь ловим ручной ответ оператора с телефона."""
    if not payload.get("fromMe"):
        return HookResult(200, "ignored_incoming_copy")
    chat_id = _chat_id_out(payload)
    if not chat_id or chat_id.endswith(_NOT_A_CHAT):
        return HookResult(200, "ignored_group")
    message_id = _message_id(payload)
    conn = connect(database)
    try:
        if message_id and is_our_message(conn, message_id):
            return HookResult(200, "ignored_broadcast")
        marked = mark_answered(conn, chat_id, phone_from_chat_id(chat_id))
    finally:
        conn.close()
    return HookResult(200, "answered" if marked else "outgoing")


def _chat_id_out(payload: dict) -> str:
    for key in ("chatId", "to"):
        value = payload.get(key)
        if isinstance(value, str) and value.strip():
            return value.strip()
    return ""


def _message(database, payload: dict, *, phrases, client, telegram) -> HookResult:
    if payload.get("fromMe"):
        return HookResult(200, "ignored_outgoing")
    chat_id = _chat_id(payload)
    if not chat_id or chat_id.endswith(_NOT_A_CHAT):
        return HookResult(200, "ignored_group")
    body = payload.get("body")
    if not isinstance(body, str) or not body.strip():
        return HookResult(200, "ignored_empty")
    waha_id = _message_id(payload)
    if not waha_id:
        return HookResult(200, "ignored_no_id")

    kind = classify_reply(body, phrases)
    phone = phone_from_chat_id(chat_id)
    conn = connect(database)
    try:
        if kind in {"stop", "no"}:
            _remember_stop(conn, client, chat_id, phone, reason="stop" if kind == "stop" else "declined")
        recipient = match_recipient(conn, phone, chat_id)
        campaign_id = recipient["campaign_id"] if recipient is not None else None
        recipient_phone = recipient["phone"] if recipient is not None else phone
        recipient_name = recipient["name"] if recipient is not None else ""
        if recipient is not None:
            telegram_status = "pending"
        else:
            telegram_status = "not_needed"
        inserted = record_inbound(
            conn,
            waha_id=waha_id,
            campaign_id=campaign_id,
            phone=recipient_phone,
            chat_id=chat_id,
            body=body,
            kind=kind,
            telegram_status=telegram_status,
        )
    finally:
        conn.close()

    if not inserted:
        return HookResult(200, "duplicate")
    if telegram_status != "pending":
        return HookResult(200, kind if kind in {"stop", "no", "yes", "other"} else "stored")

    text = format_inbound(campaign_id or "", recipient_name, recipient_phone or "", body, kind)
    try:
        telegram.send(text)
    except TelegramError:
        return HookResult(200, "telegram_pending")
    conn = connect(database)
    try:
        mark_telegram_sent(conn, waha_id)
    finally:
        conn.close()
    return HookResult(200, "telegram_sent")


def _remember_stop(conn, client, chat_id: str, phone: str | None, *, reason: str = "stop") -> None:
    if chat_id.endswith("@lid"):
        resolved = None
        try:
            resolved = client.resolve_lid(chat_id)
        except (WahaAmbiguous, WahaRejected):
            resolved = None
        pn = resolved.get("pn") if isinstance(resolved, dict) else None
        mapped = phone_from_chat_id(pn) if isinstance(pn, str) else None
        add_stop(conn, phone=mapped, chat_id=chat_id, reason=reason)
        return
    add_stop(conn, phone=phone, chat_id=chat_id, reason=reason)


def _chat_id(payload: dict) -> str:
    for key in ("chatId", "from"):
        value = payload.get(key)
        if isinstance(value, str) and value.strip():
            return value.strip()
    return ""


def _message_id(payload: dict) -> str | None:
    raw = payload.get("id")
    if isinstance(raw, str) and raw.strip():
        return raw.strip()
    if isinstance(raw, dict):
        serial = raw.get("_serialized")
        if isinstance(serial, str) and serial.strip():
            return serial.strip()
        inner = raw.get("id")
        if isinstance(inner, str) and inner.strip():
            return inner.strip()
    return None


def _ack_value(payload: dict) -> int | None:
    ack = payload.get("ack")
    if isinstance(ack, int) and not isinstance(ack, bool):
        return ack
    if isinstance(ack, str) and ack.strip().lstrip("-").isdigit():
        return int(ack.strip())
    name = str(payload.get("ackName") or "").strip().upper()
    return _ACK_NAMES.get(name)


def secrets_equal(left: str, right: str) -> bool:
    return hmac.compare_digest(left.encode("utf-8"), right.encode("utf-8"))


def make_handler(database, phrases_path, client, telegram, session_name: str, secret: str):
    class Handler(BaseHTTPRequestHandler):
        # Медленный или зависший клиент не держит поток вечно.
        timeout = 30

        def do_GET(self):
            path = self.path.split("?", 1)[0]
            if path == "/health":
                self._send(200, b'{"ok":true}')
                return
            self._send(404, b"{}")

        def do_POST(self):
            path = self.path.split("?", 1)[0]
            if path != "/webhook":
                self._send(404, b"{}")
                return
            given = self.headers.get(WEBHOOK_HEADER, "")
            if not secret or not secrets_equal(given, secret):
                self._send(401, b"{}")
                return
            try:
                length = int(self.headers.get("Content-Length", "0") or "0")
            except ValueError:
                self._send(400, b"{}")
                return
            if length < 0 or length > _MAX_BODY:
                self._send(400, b"{}")
                return
            raw = self.rfile.read(length)
            try:
                event = json.loads(raw.decode("utf-8"))
            except (UnicodeDecodeError, json.JSONDecodeError):
                self._send(400, b"{}")
                return
            phrases = load_phrases(phrases_path)
            result = handle_event(
                database,
                event,
                phrases=phrases,
                client=client,
                telegram=telegram,
                session_name=session_name,
            )
            print(f"webhook {event.get('event')} {result.action}", flush=True)
            self._send(result.status, b"{}")

        def log_message(self, fmt, *args):
            return

        def _send(self, status: int, body: bytes) -> None:
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

    return Handler


def serve(host: str, port: int, handler) -> None:
    server = ThreadingHTTPServer((host, port), handler)

    def _stop(signum, _frame) -> None:
        print(f"webhook: сигнал {signum}, останавливаюсь", flush=True)
        # shutdown() ждёт выхода serve_forever, поэтому из обработчика сигнала — в отдельном потоке.
        threading.Thread(target=server.shutdown, daemon=True).start()

    # Python под PID 1 в контейнере игнорирует SIGTERM без обработчика: docker stop ждал бы 10 с и убивал.
    signal.signal(signal.SIGTERM, _stop)
    signal.signal(signal.SIGINT, _stop)
    print(f"webhook слушает {host}:{port}", flush=True)
    try:
        server.serve_forever()
    finally:
        server.server_close()
        print("webhook остановлен", flush=True)
