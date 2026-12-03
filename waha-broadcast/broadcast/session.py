"""Первый запуск сессии default: вебхук в конфиге и QR, пока статус SCAN_QR_CODE."""

from __future__ import annotations

import io
import time
from pathlib import Path

import qrcode

from broadcast.waha import WahaAmbiguous, session_body, webhook_urls


class SessionError(Exception):
    pass


def render_qr_ascii(value: str) -> str:
    code = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, border=1)
    code.add_data(value)
    code.make(fit=True)
    buffer = io.StringIO()
    code.print_ascii(out=buffer, invert=True)
    return buffer.getvalue()


def wait_until_ready(client, attempts: int = 30, pause: float = 2, sleep=time.sleep) -> None:
    last = "WAHA не отвечает"
    for _ in range(attempts):
        try:
            if client.ping():
                return
            last = "ping не 200"
        except WahaAmbiguous as exc:
            last = str(exc)
        sleep(pause)
    raise SessionError(f"WAHA не готов: {last}")


def ensure_session(client, webhook_url: str, secret: str) -> dict:
    body = session_body(client.session, webhook_url, secret, start=False)
    current = client.get_session()
    if current is None:
        client.create_session(body)
        client.start_session()
        return client.get_session() or {"name": client.session, "status": "STARTING", "config": body["config"]}
    urls = webhook_urls(current)
    if webhook_url not in urls:
        client.update_session(body["config"])
        current = client.get_session() or current
    status = str((current or {}).get("status") or "")
    if status == "FAILED":
        client.restart_session()
        current = client.get_session() or current
    elif status in {"", "STOPPED"}:
        client.start_session()
        current = client.get_session() or current
    return current


def pair_session(
    client,
    qr_path: Path,
    *,
    max_codes: int = 6,
    max_polls: int = 40,
    pause: float = 2,
    sleep=time.sleep,
) -> dict:
    seen: list[str] = []
    for _ in range(max_polls):
        session = client.get_session() or {}
        status = str(session.get("status") or "")
        if status == "WORKING":
            return session
        if status == "FAILED":
            raise SessionError("Сессия в FAILED. Запустите session ещё раз.")
        if status != "SCAN_QR_CODE":
            sleep(pause)
            continue
        raw = client.qr_raw()
        value = raw.get("value") if isinstance(raw, dict) else None
        if not isinstance(value, str) or not value.strip():
            raise SessionError("WAHA не вернул поле value для QR.")
        png = client.qr_png()
        qr_path.parent.mkdir(parents=True, exist_ok=True)
        qr_path.write_bytes(png)
        if value not in seen:
            seen.append(value)
            art = render_qr_ascii(value)
            print(art, end="" if art.endswith("\n") else "\n")
            print(f"QR {len(seen)} из {max_codes}. Изображение: {qr_path}")
            if len(seen) >= max_codes:
                raise SessionError("WhatsApp выдал 6 кодов, а сессия не стала WORKING.")
        sleep(pause)
    raise SessionError("Сессия не перешла в WORKING.")


def format_status(session: dict | None, stops: list) -> str:
    if session is None:
        lines = ["Сессия: не создана"]
    else:
        lines = [
            f"Сессия: {session.get('name', 'default')}",
            f"Статус: {session.get('status', 'неизвестен')}",
            "Вебхук: " + (", ".join(webhook_urls(session)) or "не настроен"),
        ]
    if not stops:
        lines.append("Стоп-лист: пуст")
    else:
        lines.append(f"Стоп-лист: {len(stops)}")
        for row in stops:
            phone = row["phone"] or "номер не сопоставлен"
            chat = row["chat_id"] or "—"
            lines.append(f"- {phone} | {chat}")
    return "\n".join(lines)
