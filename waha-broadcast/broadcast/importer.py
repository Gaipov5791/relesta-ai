"""Импорт Excel. После сводки и предпросмотра ничего не отправляет."""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field
from pathlib import Path

from openpyxl import load_workbook

from broadcast.db import connect, contact_name, save_campaign
from broadcast.phones import normalize_phone
from broadcast.template import render_message

_NAME_HEADERS = {"lead name", "name", "имя"}
_PHONE_HEADERS = {"phone", "телефон", "mobile"}


@dataclass
class SkippedRow:
    row: int
    reason: str
    raw: str


@dataclass
class NameConflict:
    phone: str
    kept: str
    ignored: str


@dataclass
class ImportReport:
    campaign_id: str
    contacts: list[tuple[str, str]]
    skipped: list[SkippedRow] = field(default_factory=list)
    conflicts: list[NameConflict] = field(default_factory=list)
    previews: list[str] = field(default_factory=list)


def import_workbook(
    file: str | Path,
    database: str | Path,
    template,
    *,
    default_region: str | None = None,
) -> ImportReport:
    rows = _read_rows(Path(file))
    merged: dict[str, str] = {}
    order: list[str] = []
    skipped: list[SkippedRow] = []
    conflicts: list[NameConflict] = []

    for index, (raw_name, raw_phone) in enumerate(rows, start=2):
        phone = normalize_phone(raw_phone, default_region)
        if not phone:
            skipped.append(SkippedRow(index, "номер пропущен", _show(raw_phone)))
            continue
        name = " ".join(str(raw_name).split()) if raw_name is not None else ""
        if phone not in merged:
            merged[phone] = name
            order.append(phone)
            continue
        current = merged[phone]
        if not name:
            continue
        if not current:
            merged[phone] = name
            continue
        if name.casefold() != current.casefold():
            conflicts.append(NameConflict(phone, current, name))

    if not order:
        raise ValueError("В файле не осталось ни одного номера. Кампания не создана.")

    conn = connect(database)
    try:
        contacts: list[tuple[str, str]] = []
        for phone in order:
            name = merged[phone]
            stored = contact_name(conn, phone)
            if stored and name and stored.casefold() != name.casefold():
                conflicts.append(NameConflict(phone, stored, name))
                name = stored
            elif stored and not name:
                name = stored
            contacts.append((phone, name))
        campaign_id = uuid.uuid4().hex
        save_campaign(conn, campaign_id, contacts)
    finally:
        conn.close()

    previews = [render_message(template, name, phone) for phone, name in contacts]
    return ImportReport(campaign_id, contacts, skipped, conflicts, previews)


def _read_rows(path: Path) -> list[tuple[object, object]]:
    if not path.is_file():
        raise FileNotFoundError(f"Файл не найден: {path}")
    # data_only=True: для ячейки с формулой берём посчитанное значение, а не текст «=A1&...».
    workbook = load_workbook(path, read_only=True, data_only=True)
    try:
        sheet = workbook.worksheets[0]
        iterator = sheet.iter_rows(values_only=True)
        try:
            header = next(iterator)
        except StopIteration as exc:
            raise ValueError("В Excel нет строки заголовков.") from exc
        name_at, phone_at = _columns(header)
        rows: list[tuple[object, object]] = []
        for values in iterator:
            if values is None:
                continue
            name = values[name_at] if name_at < len(values) else None
            phone = values[phone_at] if phone_at < len(values) else None
            if _blank(name) and _blank(phone):
                continue
            rows.append((name, phone))
        return rows
    finally:
        workbook.close()


def _columns(header: tuple) -> tuple[int, int]:
    names = [str(cell).strip().casefold() if cell is not None else "" for cell in header]
    name_at = next((index for index, cell in enumerate(names) if cell in _NAME_HEADERS), None)
    phone_at = next((index for index, cell in enumerate(names) if cell in _PHONE_HEADERS), None)
    if name_at is None or phone_at is None:
        raise ValueError("Нужны колонки Lead Name и Phone.")
    return name_at, phone_at


def _blank(value: object) -> bool:
    return value is None or str(value).strip() == ""


def _show(value: object) -> str:
    if value is None:
        return ""
    return str(value).strip()
