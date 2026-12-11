"""Отправка одной кампании. Пустой ALLOWLIST означает «никому»."""

from __future__ import annotations

import random
import time
from dataclasses import dataclass, field
from pathlib import Path

from broadcast.db import (
    campaign_exists,
    campaign_recipients,
    claim_send,
    connect,
    contacted_elsewhere,
    finish_send,
    is_stopped,
    recover_stuck,
    unresolved_lids,
)
from broadcast.locking import send_lock
from broadcast.phones import normalize_phone
from broadcast.template import render_message
from broadcast.waha import WahaAmbiguous, WahaRejected, extract_message_id


class CampaignNotFound(Exception):
    pass


@dataclass
class SendReport:
    paused: bool = False
    unresolved: list[str] = field(default_factory=list)
    empty_allowlist: bool = False
    recovered: int = 0
    accepted: int = 0
    needs_review: int = 0
    failed: int = 0
    skipped_allowlist: int = 0
    skipped_stop: int = 0
    skipped_existing: int = 0
    skipped_contacted: int = 0


def jittered_delay(base: float, jitter: float = 0.8, rng=None) -> float:
    """Пауза не короче базовой. Сверху случайные миллисекунды, чтобы темп не был ровным."""
    if base <= 0:
        return 0.0
    extra = 0.0
    if jitter > 0:
        source = rng if rng is not None else random
        extra = float(source.uniform(0, jitter))
    return base + extra


def parse_allowlist(raw: str, default_region: str | None = None) -> set[str]:
    found: set[str] = set()
    for part in raw.replace(";", ",").split(","):
        phone = normalize_phone(part.strip(), default_region)
        if phone:
            found.add(phone)
    return found


def send_campaign(
    database: str | Path,
    campaign_id: str,
    *,
    allowlist: set[str],
    template,
    client,
    delay_seconds: float = 0,
    grace_seconds: float = 0,
    jitter_seconds: float = 0.8,
    rng=None,
    sleep=time.sleep,
    repeat: bool = False,
) -> SendReport:
    with send_lock(database):
        return _send_campaign(
            database,
            campaign_id,
            allowlist=allowlist,
            template=template,
            client=client,
            delay_seconds=delay_seconds,
            grace_seconds=grace_seconds,
            jitter_seconds=jitter_seconds,
            repeat=repeat,
            rng=rng,
            sleep=sleep,
        )


def _send_campaign(
    database: str | Path,
    campaign_id: str,
    *,
    allowlist: set[str],
    template,
    client,
    delay_seconds: float,
    grace_seconds: float,
    jitter_seconds: float,
    rng,
    sleep,
    repeat: bool = False,
) -> SendReport:
    report = SendReport()
    conn = connect(database)
    try:
        if not campaign_exists(conn, campaign_id):
            raise CampaignNotFound(campaign_id)
        report.unresolved = unresolved_lids(conn)
        if report.unresolved:
            report.paused = True
            return report
        if not allowlist:
            report.empty_allowlist = True
            return report
        report.recovered = recover_stuck(conn, campaign_id, grace_seconds)
        recipients = campaign_recipients(conn, campaign_id)
    finally:
        conn.close()

    for person in recipients:
        phone = person["phone"]
        if phone not in allowlist:
            report.skipped_allowlist += 1
            continue
        conn = connect(database)
        try:
            if is_stopped(conn, phone, None):
                report.skipped_stop += 1
                continue
            # Одному человеку — одно сообщение за всё время, даже из разных кампаний.
            if not repeat and contacted_elsewhere(conn, phone, campaign_id):
                report.skipped_contacted += 1
                continue
            action = claim_send(conn, campaign_id, phone)
        finally:
            conn.close()
        if action != "send":
            report.skipped_existing += 1
            continue
        outcome = _deliver(
            database,
            campaign_id,
            phone,
            person["name"] or "",
            template,
            client,
        )
        if outcome == "accepted":
            report.accepted += 1
        elif outcome == "needs_review":
            report.needs_review += 1
        elif outcome == "stopped":
            report.skipped_stop += 1
        else:
            report.failed += 1
        if outcome in {"accepted", "needs_review"} and delay_seconds > 0:
            sleep(jittered_delay(delay_seconds, jitter_seconds, rng))
    return report


def _deliver(database, campaign_id: str, phone: str, name: str, template, client) -> str:
    try:
        checked = client.check_exists(phone)
    except WahaAmbiguous as exc:
        _finish(database, campaign_id, phone, status="failed", error=f"check-exists: {exc}")
        return "failed"
    except WahaRejected as exc:
        _finish(database, campaign_id, phone, status="failed", error=str(exc))
        return "failed"

    exists = bool(checked.get("numberExists"))
    chat_id = checked.get("chatId")
    if not exists or not isinstance(chat_id, str) or not chat_id:
        _finish(database, campaign_id, phone, status="failed", error="not_on_whatsapp")
        return "failed"

    conn = connect(database)
    try:
        blocked = is_stopped(conn, phone, chat_id)
    finally:
        conn.close()
    if blocked:
        _finish(
            database,
            campaign_id,
            phone,
            status="needs_review",
            chat_id=chat_id,
            error="stopped",
        )
        return "stopped"

    text = render_message(template, name, phone)
    try:
        result = client.send_text(chat_id, text)
    except WahaAmbiguous as exc:
        _finish(
            database,
            campaign_id,
            phone,
            status="needs_review",
            chat_id=chat_id,
            error=str(exc),
        )
        return "needs_review"
    except WahaRejected as exc:
        _finish(
            database,
            campaign_id,
            phone,
            status="failed",
            chat_id=chat_id,
            error=str(exc),
        )
        return "failed"

    message_id = extract_message_id(result)
    if not message_id:
        _finish(
            database,
            campaign_id,
            phone,
            status="needs_review",
            chat_id=chat_id,
            error="missing message id",
        )
        return "needs_review"
    _finish(
        database,
        campaign_id,
        phone,
        status="accepted",
        chat_id=chat_id,
        message_id=message_id,
    )
    return "accepted"


def _finish(database, campaign_id: str, phone: str, **kwargs) -> None:
    conn = connect(database)
    try:
        finish_send(conn, campaign_id, phone, **kwargs)
    finally:
        conn.close()
