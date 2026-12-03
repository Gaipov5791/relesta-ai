"""SQLite: контакты, кампании, доставки, стоп-лист и входящие ответы."""

from __future__ import annotations

import sqlite3
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS contacts (
    phone TEXT PRIMARY KEY,
    name TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS campaigns (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS campaign_contacts (
    campaign_id TEXT NOT NULL REFERENCES campaigns(id),
    phone TEXT NOT NULL REFERENCES contacts(phone),
    PRIMARY KEY (campaign_id, phone)
);

CREATE TABLE IF NOT EXISTS deliveries (
    id INTEGER PRIMARY KEY,
    campaign_id TEXT NOT NULL REFERENCES campaigns(id),
    phone TEXT NOT NULL,
    chat_id TEXT,
    message_id TEXT,
    status TEXT NOT NULL,
    error TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (campaign_id, phone)
);

CREATE TABLE IF NOT EXISTS stop_list (
    id INTEGER PRIMARY KEY,
    phone TEXT,
    chat_id TEXT,
    reason TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_stop_phone
    ON stop_list(phone) WHERE phone IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_stop_chat
    ON stop_list(chat_id) WHERE chat_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS inbound_messages (
    waha_id TEXT PRIMARY KEY,
    campaign_id TEXT,
    phone TEXT,
    chat_id TEXT,
    body TEXT NOT NULL,
    kind TEXT NOT NULL,
    telegram_status TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_deliveries_message ON deliveries(message_id);
"""


def utcnow() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def connect(path: str | Path) -> sqlite3.Connection:
    database = Path(path)
    database.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(database, timeout=30, isolation_level=None, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    conn.execute("PRAGMA busy_timeout=30000")
    conn.executescript(SCHEMA)
    return conn


@contextmanager
def transaction(conn: sqlite3.Connection):
    conn.execute("BEGIN IMMEDIATE")
    try:
        yield
    except Exception:
        conn.execute("ROLLBACK")
        raise
    else:
        conn.execute("COMMIT")


def save_campaign(conn: sqlite3.Connection, campaign_id: str, contacts: list[tuple[str, str]]) -> None:
    now = utcnow()
    with transaction(conn):
        conn.execute(
            "INSERT INTO campaigns (id, created_at) VALUES (?, ?)",
            (campaign_id, now),
        )
        for phone, name in contacts:
            _upsert_contact(conn, phone, name, now)
            conn.execute(
                "INSERT INTO campaign_contacts (campaign_id, phone) VALUES (?, ?)",
                (campaign_id, phone),
            )


def _upsert_contact(conn: sqlite3.Connection, phone: str, name: str, now: str) -> None:
    row = conn.execute("SELECT name FROM contacts WHERE phone = ?", (phone,)).fetchone()
    if row is None:
        conn.execute(
            "INSERT INTO contacts (phone, name, updated_at) VALUES (?, ?, ?)",
            (phone, name, now),
        )
        return
    if name and not row["name"]:
        conn.execute(
            "UPDATE contacts SET name = ?, updated_at = ? WHERE phone = ?",
            (name, now, phone),
        )


def contact_name(conn: sqlite3.Connection, phone: str) -> str | None:
    row = conn.execute("SELECT name FROM contacts WHERE phone = ?", (phone,)).fetchone()
    if row is None:
        return None
    return row["name"]


def campaign_exists(conn: sqlite3.Connection, campaign_id: str) -> bool:
    row = conn.execute("SELECT 1 FROM campaigns WHERE id = ?", (campaign_id,)).fetchone()
    return row is not None


def campaign_recipients(conn: sqlite3.Connection, campaign_id: str) -> list[sqlite3.Row]:
    return list(
        conn.execute(
            """
            SELECT c.phone, c.name
            FROM campaign_contacts cc
            JOIN contacts c ON c.phone = cc.phone
            WHERE cc.campaign_id = ?
            ORDER BY c.phone
            """,
            (campaign_id,),
        )
    )


def recover_stuck(conn: sqlite3.Connection, campaign_id: str, grace_seconds: float) -> int:
    cutoff = (datetime.now(timezone.utc) - timedelta(seconds=grace_seconds)).isoformat()
    now = utcnow()
    with transaction(conn):
        cursor = conn.execute(
            """
            UPDATE deliveries
            SET status = 'needs_review',
                error = 'no response saved',
                updated_at = ?
            WHERE campaign_id = ?
              AND status = 'sending'
              AND updated_at <= ?
            """,
            (now, campaign_id, cutoff),
        )
        return cursor.rowcount


def claim_send(conn: sqlite3.Connection, campaign_id: str, phone: str) -> str:
    """Вернуть send, если эта пара ещё не ушла и не ждёт проверки."""
    now = utcnow()
    with transaction(conn):
        row = conn.execute(
            "SELECT status, error FROM deliveries WHERE campaign_id = ? AND phone = ?",
            (campaign_id, phone),
        ).fetchone()
        if row is None:
            conn.execute(
                """
                INSERT INTO deliveries
                    (campaign_id, phone, status, created_at, updated_at)
                VALUES (?, ?, 'sending', ?, ?)
                """,
                (campaign_id, phone, now, now),
            )
            return "send"
        if row["status"] == "failed" and row["error"] != "stopped":
            conn.execute(
                """
                UPDATE deliveries
                SET status = 'sending', error = NULL, message_id = NULL, updated_at = ?
                WHERE campaign_id = ? AND phone = ?
                """,
                (now, campaign_id, phone),
            )
            return "send"
        return "skip"


def finish_send(
    conn: sqlite3.Connection,
    campaign_id: str,
    phone: str,
    *,
    status: str,
    chat_id: str | None = None,
    message_id: str | None = None,
    error: str | None = None,
) -> bool:
    now = utcnow()
    with transaction(conn):
        cursor = conn.execute(
            """
            UPDATE deliveries
            SET status = ?, chat_id = COALESCE(?, chat_id), message_id = ?,
                error = ?, updated_at = ?
            WHERE campaign_id = ? AND phone = ? AND status = 'sending'
            """,
            (status, chat_id, message_id, error, now, campaign_id, phone),
        )
        return cursor.rowcount == 1


def unresolved_lids(conn: sqlite3.Connection) -> list[str]:
    rows = conn.execute(
        """
        SELECT chat_id FROM stop_list
        WHERE phone IS NULL AND chat_id LIKE '%@lid'
        ORDER BY chat_id
        """
    )
    return [row["chat_id"] for row in rows]


def is_stopped(conn: sqlite3.Connection, phone: str | None, chat_id: str | None) -> bool:
    if phone:
        row = conn.execute("SELECT 1 FROM stop_list WHERE phone = ?", (phone,)).fetchone()
        if row is not None:
            return True
    if chat_id:
        row = conn.execute("SELECT 1 FROM stop_list WHERE chat_id = ?", (chat_id,)).fetchone()
        if row is not None:
            return True
    return False


def add_stop(
    conn: sqlite3.Connection,
    *,
    phone: str | None,
    chat_id: str | None,
    reason: str,
) -> None:
    if not phone and not chat_id:
        return
    now = utcnow()
    with transaction(conn):
        by_phone = None
        by_chat = None
        if phone:
            by_phone = conn.execute("SELECT id, chat_id FROM stop_list WHERE phone = ?", (phone,)).fetchone()
        if chat_id:
            by_chat = conn.execute("SELECT id, phone FROM stop_list WHERE chat_id = ?", (chat_id,)).fetchone()
        if by_phone is not None:
            if chat_id and not by_phone["chat_id"]:
                conn.execute("UPDATE stop_list SET chat_id = ? WHERE id = ?", (chat_id, by_phone["id"]))
            return
        if by_chat is not None:
            if phone and not by_chat["phone"]:
                conn.execute("UPDATE stop_list SET phone = ? WHERE id = ?", (phone, by_chat["id"]))
            return
        conn.execute(
            "INSERT INTO stop_list (phone, chat_id, reason, created_at) VALUES (?, ?, ?, ?)",
            (phone, chat_id, reason, now),
        )


def list_stops(conn: sqlite3.Connection) -> list[sqlite3.Row]:
    return list(conn.execute("SELECT phone, chat_id, reason, created_at FROM stop_list ORDER BY id"))


def resolve_lid(conn: sqlite3.Connection, chat_id: str, phone: str) -> bool:
    with transaction(conn):
        row = conn.execute("SELECT id FROM stop_list WHERE chat_id = ?", (chat_id,)).fetchone()
        if row is None:
            return False
        other = conn.execute(
            "SELECT id, chat_id FROM stop_list WHERE phone = ? AND id != ?",
            (phone, row["id"]),
        ).fetchone()
        if other is not None:
            conn.execute("DELETE FROM stop_list WHERE id = ?", (row["id"],))
            if not other["chat_id"]:
                conn.execute("UPDATE stop_list SET chat_id = ? WHERE id = ?", (chat_id, other["id"]))
            return True
        conn.execute("UPDATE stop_list SET phone = ? WHERE id = ?", (phone, row["id"]))
        return True


def record_inbound(
    conn: sqlite3.Connection,
    *,
    waha_id: str,
    campaign_id: str | None,
    phone: str | None,
    chat_id: str,
    body: str,
    kind: str,
    telegram_status: str,
) -> bool:
    now = utcnow()
    try:
        with transaction(conn):
            conn.execute(
                """
                INSERT INTO inbound_messages
                    (waha_id, campaign_id, phone, chat_id, body, kind, telegram_status, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (waha_id, campaign_id, phone, chat_id, body, kind, telegram_status, now),
            )
    except sqlite3.IntegrityError:
        return False
    return True


def mark_telegram_sent(conn: sqlite3.Connection, waha_id: str) -> None:
    with transaction(conn):
        conn.execute(
            "UPDATE inbound_messages SET telegram_status = 'sent' WHERE waha_id = ? AND telegram_status = 'pending'",
            (waha_id,),
        )


def match_recipient(conn: sqlite3.Connection, phone: str | None, chat_id: str | None) -> sqlite3.Row | None:
    return conn.execute(
        """
        SELECT d.campaign_id, d.phone, d.chat_id, d.status, c.name
        FROM deliveries d
        JOIN contacts c ON c.phone = d.phone
        WHERE d.status IN ('sending', 'accepted', 'delivered', 'needs_review')
          AND (
                (? IS NOT NULL AND d.phone = ?)
             OR (? IS NOT NULL AND d.chat_id = ?)
          )
        ORDER BY d.updated_at DESC
        LIMIT 1
        """,
        (phone, phone, chat_id, chat_id),
    ).fetchone()


def apply_ack(conn: sqlite3.Connection, message_id: str, ack: int) -> str | None:
    if not message_id or ack < 2:
        return None
    now = utcnow()
    with transaction(conn):
        cursor = conn.execute(
            """
            UPDATE deliveries
            SET status = 'delivered', updated_at = ?
            WHERE message_id = ? AND status IN ('accepted', 'sending')
            """,
            (now, message_id),
        )
        if cursor.rowcount:
            return "delivered"
    return None


def delivery_row(conn: sqlite3.Connection, campaign_id: str, phone: str) -> sqlite3.Row | None:
    return conn.execute(
        "SELECT * FROM deliveries WHERE campaign_id = ? AND phone = ?",
        (campaign_id, phone),
    ).fetchone()
