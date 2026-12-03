"""Классификация коротких ответов. Список фраз лежит в отдельном файле."""

from __future__ import annotations

import re
from pathlib import Path

_PUNCTUATION = re.compile(r"[^\w\s']+", re.UNICODE)


def load_phrases(path: str | Path) -> dict[str, list[str]]:
    phrases = {"stop": [], "yes": []}
    section: str | None = None
    file = Path(path)
    if not file.is_file():
        raise FileNotFoundError(f"Файл фраз не найден: {file}")
    for line in file.read_text(encoding="utf-8").splitlines():
        raw = line.strip()
        if not raw or raw.startswith("#"):
            continue
        if raw.startswith("[") and raw.endswith("]"):
            section = raw[1:-1].strip().casefold()
            continue
        if section in phrases:
            phrases[section].append(normalize_reply(raw))
    return phrases


def normalize_reply(text: str) -> str:
    folded = text.casefold().replace("ё", "е")
    cleaned = _PUNCTUATION.sub(" ", folded)
    return " ".join(cleaned.split())


def classify_reply(text: str, phrases: dict[str, list[str]]) -> str:
    normal = normalize_reply(text)
    if not normal:
        return "other"
    if _matches(normal, phrases.get("stop", [])):
        return "stop"
    if _matches(normal, phrases.get("yes", [])):
        return "yes"
    return "other"


def _matches(normal: str, phrases: list[str]) -> bool:
    words = normal.split(" ")
    for phrase in phrases:
        if not phrase:
            continue
        if " " in phrase:
            if phrase in normal:
                return True
        elif phrase in words:
            return True
    return False
