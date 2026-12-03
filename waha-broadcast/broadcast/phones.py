"""Приведение телефона из Excel к одному цифровому ключу."""

from __future__ import annotations

import math
import re

import phonenumbers

_SEPARATORS = (" ", "-", "(", ")", ".", "\t", "\u00a0")


def excel_phone_to_text(value: object) -> str:
    """Число Excel остаётся полными цифрами, без научной записи."""
    if value is None or isinstance(value, bool):
        return ""
    if isinstance(value, int):
        return str(value)
    if isinstance(value, float):
        if not math.isfinite(value) or not value.is_integer():
            return ""
        return str(int(value))
    return str(value).strip()


def normalize_phone(value: object, default_region: str | None = None) -> str | None:
    raw = excel_phone_to_text(value)
    if not raw:
        return None
    if re.search(r"[eE]", raw):
        return None
    for separator in _SEPARATORS:
        raw = raw.replace(separator, "")
    if raw.startswith("00"):
        raw = "+" + raw[2:]
    if not raw.startswith("+") and raw.isdigit():
        parsed = _parse("+" + raw, None)
        if parsed is not None:
            return _key(parsed)
        if not default_region:
            return None
        parsed = _parse(raw, default_region)
        return _key(parsed) if parsed is not None else None
    if raw.startswith("+"):
        parsed = _parse(raw, None)
        return _key(parsed) if parsed is not None else None
    if not default_region:
        return None
    parsed = _parse(raw, default_region)
    return _key(parsed) if parsed is not None else None


def phone_from_chat_id(chat_id: str | None) -> str | None:
    if not chat_id or "@" not in chat_id:
        return None
    local, suffix = chat_id.split("@", 1)
    if suffix in {"lid", "g.us", "broadcast"}:
        return None
    digits = "".join(character for character in local if character.isdigit())
    return digits or None


def lid_chat_id(value: str) -> str:
    text = value.strip()
    if text.endswith("@lid"):
        return text
    digits = "".join(character for character in text if character.isdigit())
    if not digits:
        raise ValueError("нужен идентификатор @lid")
    return f"{digits}@lid"


def _parse(text: str, region: str | None):
    try:
        number = phonenumbers.parse(text, region)
    except phonenumbers.NumberParseException:
        return None
    if not phonenumbers.is_valid_number(number):
        return None
    return number


def _key(number) -> str:
    return f"{number.country_code}{number.national_number}"
