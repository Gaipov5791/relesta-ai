"""Пересылка положительного ответа в рабочий чат. Токен бота Relesta не используется."""

from __future__ import annotations

import requests


class TelegramError(Exception):
    pass


class TelegramClient:
    def __init__(self, token: str, chat_id: str, timeout: float = 20) -> None:
        self.token = token
        self.chat_id = chat_id
        self.timeout = timeout

    def send(self, text: str) -> None:
        if not self.token or not self.chat_id:
            raise TelegramError("TELEGRAM_BOT_TOKEN или TELEGRAM_CHAT_ID не задан")
        url = f"https://api.telegram.org/bot{self.token}/sendMessage"
        try:
            response = requests.post(
                url,
                json={"chat_id": self.chat_id, "text": text},
                timeout=self.timeout,
            )
        except (requests.Timeout, requests.ConnectionError) as exc:
            raise TelegramError(exc.__class__.__name__) from exc
        if response.status_code >= 400:
            raise TelegramError(f"HTTP {response.status_code}")


def format_yes(campaign_id: str, name: str, phone: str, body: str) -> str:
    shown = name.strip() or "—"
    return f"Кампания: {campaign_id}\nИмя: {shown}\nНомер: {phone}\nТекст: {body}"
