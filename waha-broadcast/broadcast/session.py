"""Сессия default: вебхук в конфиге, привязка по QR или по коду, смена номера."""

from __future__ import annotations

import io
import time
from pathlib import Path

import qrcode

from broadcast.waha import (
    WEBHOOK_EVENTS,
    WahaAmbiguous,
    WahaRejected,
    linked_phone,
    session_body,
    webhook_events,
    webhook_urls,
)

# WhatsApp держит код привязки около 2,5 минут, потом сессия уходит в FAILED.
CODE_WAIT_SECONDS = 170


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
    stale_events = sorted(webhook_events(current, webhook_url)) != sorted(WEBHOOK_EVENTS)
    if webhook_url not in urls or stale_events:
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


def release_number(client, *, attempts: int = 30, pause: float = 1, sleep=time.sleep) -> dict:
    """Отвязать текущий номер и поднять чистую сессию до SCAN_QR_CODE."""
    try:
        client.logout_session()
    except WahaRejected:
        # Сессия могла быть не привязана (FAILED после истёкшего кода). Это не ошибка.
        pass
    return wait_for_pairing(client, attempts=attempts, pause=pause, sleep=sleep)


def wait_for_pairing(client, *, attempts: int = 30, pause: float = 1, sleep=time.sleep) -> dict:
    """Дождаться SCAN_QR_CODE (или WORKING). FAILED и STOPPED перезапускаются один раз."""
    kicked = False
    session: dict = {}
    for _ in range(attempts):
        session = client.get_session() or {}
        status = str(session.get("status") or "")
        if status in {"SCAN_QR_CODE", "WORKING"}:
            return session
        if status in {"FAILED", "STOPPED", ""} and not kicked:
            kicked = True
            if status == "FAILED":
                client.restart_session()
            else:
                client.start_session()
        sleep(pause)
    raise SessionError(f"Сессия не дошла до SCAN_QR_CODE (статус {session.get('status') or 'неизвестен'}).")


def pair_by_code(
    client,
    phone: str,
    *,
    wait_seconds: float = CODE_WAIT_SECONDS,
    pause: float = 2,
    sleep=time.sleep,
    clock=time.monotonic,
    out=print,
) -> dict:
    """Один код на номер. Пока ждём ввода, ни новый код, ни QR не запрашиваются:
    любой из этих запросов делает выданный код недействительным."""
    session = wait_for_pairing(client, sleep=sleep)
    if str(session.get("status") or "") == "WORKING":
        return session
    code = client.request_code(phone)
    out("")
    out(f"КОД ПРИВЯЗКИ: {code}")
    out("")
    out("Введите его в течение 2 минут на телефоне с этим номером:")
    out("WhatsApp Business → ⋮ → Связанные устройства → Привязка устройства →")
    out("«Привязать по номеру телефона» → ввести код.")
    out("Новый код не запрашивайте, пока этот не истёк: старый сразу перестанет работать.")
    deadline = clock() + wait_seconds
    while clock() < deadline:
        sleep(pause)
        session = client.get_session() or {}
        status = str(session.get("status") or "")
        if status == "WORKING":
            return session
        if status == "FAILED":
            raise SessionError("Код не принят или истёк. Запустите команду ещё раз, будет новый код.")
    raise SessionError("Код истёк. Запустите команду ещё раз, будет новый код.")


def format_status(session: dict | None, stops: list) -> str:
    if session is None:
        lines = ["Сессия: не создана"]
    else:
        phone = linked_phone(session)
        lines = [
            f"Сессия: {session.get('name', 'default')}",
            f"Статус: {session.get('status', 'неизвестен')}",
            "Номер: " + (f"+{phone}" if phone else "не привязан"),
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
