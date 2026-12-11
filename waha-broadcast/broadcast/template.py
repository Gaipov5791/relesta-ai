"""Шаблоны EN и RU. Текст меняется в файлах templates/, код подставляет только {name}.

Язык: русский, если имя написано кириллицей, в имени есть пометка «русскоговорящий»
или номер российский/казахстанский (+7). Пометка «англоговорящий» всегда даёт английский.
"""

from __future__ import annotations

import re
from collections.abc import Mapping
from pathlib import Path

_EMPTY = {
    "en": ("Hello, {name}!", "Hello!"),
    "ru": ("Здравствуйте, {name}!", "Здравствуйте!"),
}
_CYRILLIC = re.compile(r"[А-Яа-яЁё]")
# Записи вида «Без имени (…)», «Unknown name», служебные пометки чат-бота — не имя.
_PLACEHOLDER = re.compile(r"без\s+имени|unknown|no\s+name|chatbot|неизвестн|^[\W\d_]+$", re.IGNORECASE)

Templates = Mapping[str, str]


def load_template(path: str | Path) -> str:
    file = Path(path)
    if not file.is_file():
        raise FileNotFoundError(f"Шаблон не найден: {file}")
    # Файл мог прийти с Windows-переводами строк: в WhatsApp уходит только \n.
    return file.read_text(encoding="utf-8").replace("\r\n", "\n")


def load_templates(path: str | Path) -> dict[str, str]:
    """EN из TEMPLATE_PATH, RU из соседнего message.ru.txt, если он есть."""
    english = Path(path)
    templates = {"en": load_template(english)}
    russian = english.with_name(english.name.replace(".en.", ".ru."))
    if russian != english and russian.is_file():
        templates["ru"] = load_template(russian)
    return templates


def clean_name(raw: str | None) -> str:
    text = " ".join(str(raw or "").split())
    if not text or _PLACEHOLDER.search(text):
        return ""
    if text.isupper() or text.islower():
        text = text.title()
    return text


def pick_language(raw_name: str | None, phone: str | None) -> str:
    text = str(raw_name or "").casefold()
    if "англоговор" in text:
        return "en"
    if "русскоговор" in text:
        return "ru"
    if _CYRILLIC.search(clean_name(raw_name)):
        return "ru"
    if phone and str(phone).startswith("7"):
        return "ru"
    return "en"


def render_message(template: str | Templates, name: str | None, phone: str | None = None) -> str:
    if isinstance(template, Mapping):
        language = pick_language(name, phone)
        text = template.get(language) or template["en"]
    else:
        text = template
    clean = clean_name(name)
    if not clean:
        for prefix, replacement in _EMPTY.values():
            if text.startswith(prefix):
                text = replacement + text[len(prefix) :]
                break
    return text.replace("{name}", clean)
