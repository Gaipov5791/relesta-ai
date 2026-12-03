"""Английский шаблон. Текст меняется в файле, код подставляет только {name}."""

from __future__ import annotations

from pathlib import Path

_EMPTY_PREFIX = "Hello, {name}!"
_EMPTY_REPLACEMENT = "Hello!"


def load_template(path: str | Path) -> str:
    file = Path(path)
    if not file.is_file():
        raise FileNotFoundError(f"Шаблон не найден: {file}")
    return file.read_text(encoding="utf-8")


def render_message(template: str, name: str) -> str:
    clean = " ".join(name.split())
    text = template
    if not clean and text.startswith(_EMPTY_PREFIX):
        text = _EMPTY_REPLACEMENT + text[len(_EMPTY_PREFIX) :]
    return text.replace("{name}", clean)
