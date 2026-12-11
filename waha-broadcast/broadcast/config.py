"""Настройки из окружения. Секреты в код и в репозиторий не записываются."""

from __future__ import annotations

import os
from dataclasses import dataclass
from datetime import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def _path(name: str, default: Path) -> Path:
    raw = os.environ.get(name, "").strip()
    return Path(raw) if raw else default


def _int(name: str, default: int) -> int:
    raw = os.environ.get(name, "").strip()
    if not raw:
        return default
    return int(raw)


def _float(name: str, default: float) -> float:
    raw = os.environ.get(name, "").strip()
    if not raw:
        return default
    return float(raw)


def _bool(name: str, default: bool = False) -> bool:
    raw = os.environ.get(name, "").strip().lower()
    if not raw:
        return default
    return raw in {"1", "true", "yes", "on"}


def _clock(name: str, default: str) -> time:
    raw = os.environ.get(name, "").strip() or default
    hour, minute = raw.split(":", 1)
    return time(int(hour), int(minute))


@dataclass(frozen=True)
class Settings:
    waha_base_url: str
    waha_api_key: str
    waha_session: str
    webhook_url: str
    webhook_secret: str
    webhook_host: str
    webhook_port: int
    database_path: Path
    allowlist_raw: str
    default_region: str | None
    send_delay_seconds: float
    send_jitter_seconds: float
    send_review_grace_seconds: float
    drip_enabled: bool
    drip_campaign: str
    drip_timezone: str
    drip_window_start: time
    drip_window_end: time
    drip_start_cap: int
    drip_growth: float
    drip_max_cap: int
    drip_quiet_after: int
    drip_fail_streak: int
    drip_weekends: bool
    remind_after_minutes: int
    remind_every_hours: int
    remind_max: int
    telegram_bot_token: str
    telegram_chat_id: str
    template_path: Path
    phrases_path: Path
    qr_path: Path
    waha_timeout: float

    @classmethod
    def from_env(cls) -> Settings:
        region = os.environ.get("DEFAULT_REGION", "").strip() or None
        return cls(
            waha_base_url=os.environ.get("WAHA_BASE_URL", "http://waha:3000").strip().rstrip("/"),
            waha_api_key=os.environ.get("WAHA_API_KEY", "").strip(),
            waha_session=os.environ.get("WAHA_SESSION", "default").strip() or "default",
            webhook_url=os.environ.get("WEBHOOK_URL", "http://mailer:8080/webhook").strip(),
            webhook_secret=os.environ.get("WEBHOOK_SECRET", "").strip(),
            webhook_host=os.environ.get("WEBHOOK_HOST", "0.0.0.0").strip() or "0.0.0.0",
            webhook_port=_int("WEBHOOK_PORT", 8080),
            database_path=_path("DATABASE_PATH", ROOT / "data" / "broadcast.db"),
            allowlist_raw=os.environ.get("ALLOWLIST", ""),
            default_region=region,
            send_delay_seconds=float(os.environ.get("SEND_DELAY_SECONDS", "5").strip() or "5"),
            send_jitter_seconds=_float("SEND_JITTER_SECONDS", 0.8),
            send_review_grace_seconds=float(
                os.environ.get("SEND_REVIEW_GRACE_SECONDS", "0").strip() or "0"
            ),
            telegram_bot_token=os.environ.get("TELEGRAM_BOT_TOKEN", "").strip(),
            telegram_chat_id=os.environ.get("TELEGRAM_CHAT_ID", "").strip(),
            template_path=_path("TEMPLATE_PATH", ROOT / "templates" / "message.en.txt"),
            phrases_path=_path("PHRASES_PATH", ROOT / "phrases" / "replies.txt"),
            qr_path=_path("QR_PATH", ROOT / "data" / "qr.png"),
            waha_timeout=float(os.environ.get("WAHA_TIMEOUT", "30").strip() or "30"),
            drip_enabled=_bool("DRIP_ENABLED", False),
            drip_campaign=os.environ.get("DRIP_CAMPAIGN", "").strip(),
            drip_timezone=os.environ.get("DRIP_TIMEZONE", "Asia/Dubai").strip() or "Asia/Dubai",
            drip_window_start=_clock("DRIP_WINDOW_START", "09:00"),
            drip_window_end=_clock("DRIP_WINDOW_END", "20:00"),
            drip_start_cap=_int("DRIP_START_CAP", 3),
            drip_growth=_float("DRIP_GROWTH", 1.18),
            drip_max_cap=_int("DRIP_MAX_CAP", 30),
            drip_quiet_after=_int("DRIP_QUIET_AFTER", 20),
            drip_fail_streak=_int("DRIP_FAIL_STREAK", 3),
            drip_weekends=_bool("DRIP_WEEKENDS", False),
            remind_after_minutes=_int("REMIND_AFTER_MINUTES", 60),
            remind_every_hours=_int("REMIND_EVERY_HOURS", 24),
            remind_max=_int("REMIND_MAX", 3),
        )

    def allowlist(self) -> set[str]:
        from broadcast.phones import normalize_phone

        found: set[str] = set()
        for part in self.allowlist_raw.replace(";", ",").split(","):
            phone = normalize_phone(part.strip(), self.default_region)
            if phone:
                found.add(phone)
        return found


def require_configured(value: str, name: str) -> str:
    if len(value.strip()) < 8:
        raise SystemExit(
            f"{name} пустой или короче 8 символов. Заполните .env и не коммитьте его."
        )
    return value.strip()
