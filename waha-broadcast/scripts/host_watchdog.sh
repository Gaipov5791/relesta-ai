#!/bin/sh
# Сторож на хосте (cron каждые 5 минут). Запускает health внутри mailer
# (health сам пишет в Telegram, если сессия WhatsApp отвалилась или WAHA не отвечает).
# Если не отвечает сам mailer — алерт уходит напрямую через curl: один на падение, один на восстановление.
set -u
cd "$(dirname "$0")/.." || exit 1
STATE=/var/tmp/waha-broadcast-watchdog.down

if docker compose -p waha-broadcast exec -T mailer true >/dev/null 2>&1; then
    docker compose -p waha-broadcast exec -T mailer python -m broadcast health
    CODE=$?
    [ -f "$STATE" ] || exit "$CODE"
    rm -f "$STATE"
    MSG="WAHA alert: контейнер mailer снова отвечает."
else
    echo "$(date -u +%FT%TZ) mailer не отвечает"
    [ -f "$STATE" ] && exit 2
    date -u +%FT%TZ > "$STATE"
    MSG="WAHA alert: контейнер mailer не отвечает. Рассылка и приём ответов стоят. Проверка: cd /opt/waha-broadcast && docker compose -p waha-broadcast ps"
    CODE=2
fi

TOKEN=$(sed -n 's/^TELEGRAM_BOT_TOKEN=//p' .env | tr -d '\r"')
CHAT=$(sed -n 's/^TELEGRAM_CHAT_ID=//p' .env | tr -d '\r"')
if [ -n "$TOKEN" ] && [ -n "$CHAT" ]; then
    curl -sS -m 20 -o /dev/null "https://api.telegram.org/bot$TOKEN/sendMessage" \
        --data-urlencode "chat_id=$CHAT" --data-urlencode "text=$MSG"
fi
exit "$CODE"
