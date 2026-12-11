"""Алерты в тот же Telegram-чат. Одно сообщение на смену состояния или проблемный send."""

from __future__ import annotations

import json
import os
import tempfile
import time
from pathlib import Path

from broadcast.send import SendReport
from broadcast.telegram import TelegramClient, TelegramError

BAD_SESSION = frozenset({"FAILED", "STOPPED"})
WATCH_SESSION = frozenset({"WORKING", "FAILED", "STOPPED", "SCAN_QR_CODE", "STARTING"})


def state_path_for(database: str | Path) -> Path:
    return Path(database).resolve().parent / "alert_state.json"


def load_state(path: Path) -> dict:
    if not path.exists():
        return {}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}
    return data if isinstance(data, dict) else {}


def save_state(path: Path, state: dict) -> None:
    """Атомарная запись: вебхук и cron health пишут один файл, читатель не видит полфайла."""
    path.parent.mkdir(parents=True, exist_ok=True)
    data = json.dumps(state, ensure_ascii=False, indent=2) + "\n"
    handle, temp = tempfile.mkstemp(dir=path.parent, prefix=path.name, suffix=".tmp")
    try:
        with os.fdopen(handle, "w", encoding="utf-8") as file:
            file.write(data)
        _replace(temp, path)
    except BaseException:
        try:
            os.unlink(temp)
        except OSError:
            pass
        raise


def _replace(source: str, target: Path, attempts: int = 10) -> None:
    # На Linux os.replace атомарен сразу. На Windows файл может быть на миг занят читателем.
    for attempt in range(attempts):
        try:
            os.replace(source, target)
            return
        except PermissionError:
            if attempt == attempts - 1:
                raise
            time.sleep(0.05)


def format_session_alert(status: str, *, recovered: bool = False) -> str:
    if recovered:
        return f"WAHA alert: сессия снова WORKING (было {status})."
    return f"WAHA alert: сессия {status}."


def format_send_alert(campaign_id: str, report: SendReport) -> str:
    return (
        f"WAHA alert: send кампании {campaign_id}\n"
        f"accepted={report.accepted} needs_review={report.needs_review} "
        f"failed={report.failed} stop={report.skipped_stop} "
        f"recovered_sending={report.recovered}"
    )


def format_health_alert(kind: str, detail: str) -> str:
    return f"WAHA alert: {kind}: {detail}"


def notify(telegram: TelegramClient | None, text: str) -> bool:
    if telegram is None:
        return False
    try:
        telegram.send(text)
    except TelegramError:
        return False
    return True


def session_status_from_payload(payload: dict) -> str:
    for key in ("status", "Status"):
        value = payload.get(key)
        if isinstance(value, str) and value.strip():
            return value.strip().upper()
    return ""


def handle_session_status(
    telegram: TelegramClient | None,
    state_file: Path,
    status: str,
) -> str:
    status = status.strip().upper()
    if not status or status not in WATCH_SESSION:
        return "ignored_status"
    state = load_state(state_file)
    previous = str(state.get("session_status") or "")
    if status == previous:
        return "unchanged"
    state["session_status"] = status
    save_state(state_file, state)
    if status in BAD_SESSION:
        notify(telegram, format_session_alert(status))
        return "alert_bad"
    if status == "WORKING" and previous in BAD_SESSION:
        notify(telegram, format_session_alert(previous, recovered=True))
        return "alert_recovered"
    return "status_noted"


def alert_send_problems(
    telegram: TelegramClient | None,
    campaign_id: str,
    report: SendReport,
) -> bool:
    if report.paused or report.empty_allowlist:
        return False
    if report.failed <= 0 and report.needs_review <= 0:
        return False
    return notify(telegram, format_send_alert(campaign_id, report))


def run_health(
    client,
    telegram: TelegramClient | None,
    state_file: Path,
) -> tuple[int, str]:
    """Ping WAHA и статус сессии. Алерт только при смене. Возвращает (exit_code, summary)."""
    state = load_state(state_file)
    previous = str(state.get("health") or "ok")

    try:
        ready = bool(client.ping())
    except Exception as exc:  # noqa: BLE001 — любой сбой WAHA = down
        ready = False
        detail = f"{type(exc).__name__}: {exc}"
    else:
        detail = "ping ok" if ready else "ping failed"

    session_status = ""
    if ready:
        try:
            session = client.get_session() or {}
            session_status = str(session.get("status") or "").upper()
        except Exception as exc:  # noqa: BLE001
            ready = False
            detail = f"session: {type(exc).__name__}: {exc}"

    if not ready:
        current = "down"
        summary = detail
    elif session_status in BAD_SESSION or session_status == "SCAN_QR_CODE":
        current = session_status.lower() or "bad"
        summary = f"session {session_status}"
    elif session_status == "WORKING":
        current = "ok"
        summary = "WORKING"
    else:
        current = "degraded"
        summary = f"session {session_status or 'unknown'}"

    if current != previous:
        state["health"] = current
        if session_status:
            state["session_status"] = session_status
        save_state(state_file, state)
        if current == "ok" and previous != "ok":
            notify(telegram, format_health_alert("восстановлено", summary))
        elif current != "ok":
            notify(telegram, format_health_alert("проблема", summary))

    code = 0 if current == "ok" else 1
    return code, f"{current}: {summary}"
