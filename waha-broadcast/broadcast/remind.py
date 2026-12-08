"""Напоминания в Telegram: человек откликнулся, а ему никто не ответил с телефона."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

from broadcast.alerts import notify
from broadcast.db import connect, due_reminders, mark_reminded

_SHOW = 15
_BODY = 120


@dataclass
class RemindReport:
    due: int = 0
    sent: bool = False


def format_reminder(rows) -> str:
    lines = [f"Напоминание: {len(rows)} без ответа в WhatsApp"]
    for row in rows[:_SHOW]:
        name = (row["name"] or "").strip() or "—"
        body = " ".join(str(row["body"] or "").split())
        if len(body) > _BODY:
            body = body[: _BODY - 1] + "…"
        when = str(row["created_at"] or "")[:16].replace("T", " ")
        lines.append(f"• {name}, +{row['phone'] or '?'} ({when} UTC): {body}")
    if len(rows) > _SHOW:
        lines.append(f"…и ещё {len(rows) - _SHOW}")
    lines.append("Ответьте с телефона рассылки — напоминания по этому чату прекратятся.")
    return "\n".join(lines)


def run_reminders(
    database: str | Path,
    telegram,
    *,
    after_minutes: float,
    every_hours: float,
    max_count: int,
) -> RemindReport:
    conn = connect(database)
    try:
        rows = due_reminders(conn, after_minutes=after_minutes, every_hours=every_hours, max_count=max_count)
    finally:
        conn.close()
    report = RemindReport(due=len(rows))
    if not rows:
        return report
    if not notify(telegram, format_reminder(rows)):
        return report
    conn = connect(database)
    try:
        mark_reminded(conn, [row["waha_id"] for row in rows])
    finally:
        conn.close()
    report.sent = True
    return report
