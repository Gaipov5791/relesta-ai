# Прототип рассылки WhatsApp

Отдельный сервис в этой папке: Python, WAHA и SQLite в Docker Compose. Relesta, Supabase и WhatsApp Cloud API он не вызывает и не меняет. Экраны Relesta через него ничего не отправляют.

Первая версия пишет только номерам из `ALLOWLIST`. Пустой список означает «никому». Боевой Excel в репозиторий не кладётся. Секреты остаются в `.env` на VPS.

## Как это устроено

Два контейнера в одной сети, порты наружу не публикуются.

- `waha` — образ `devlikeapro/waha:gows-2026.11.1`, движок GOWS, ключ в заголовке `X-Api-Key`. Сессия хранится в volume `waha_sessions`.
- `mailer` — импорт, отправка и вебхук `http://mailer:8080/webhook`. База — volume `mailer_data`, файл `/data/broadcast.db`.

Глобальный `WHATSAPP_HOOK_URL` не задаётся: вебхук записан только в сессии `default`, чтобы одно входящее не пришло дважды.

## Первый запуск на чистом VPS

На сервере нужны Docker и Docker Compose.

```bash
cd waha-broadcast
cp .env.example .env
```

В `.env` заполните:

- `WAHA_API_KEY` и `WEBHOOK_SECRET` — длинные случайные строки, например `openssl rand -hex 24`;
- `ALLOWLIST` — два тестовых номера через запятую, в международном виде;
- `TELEGRAM_BOT_TOKEN` и `TELEGRAM_CHAT_ID` — отдельный рабочий бот, не бот Relesta.

Дальше:

```bash
docker compose up -d --build
docker compose exec mailer python -m broadcast session
```

Команда ждёт WAHA, создаёт сессию `default`, если её ещё нет, и запускает её. В конфиг сразу попадает вебхук на `http://mailer:8080/webhook`, секрет в заголовке `X-Webhook-Secret` и события `message`, `message.ack`, `session.status`.

Пока статус `SCAN_QR_CODE`, команда обновляет код. Первый код живёт около минуты, следующие короче, всего их не больше шести. PNG сохраняется в `/data/qr.png`. В терминале рисуется QR из поля `value` (`GET /api/default/auth/qr?format=raw`). Сама строка `value` на экран не печатается.

Забрать картинку на свой компьютер:

```bash
docker compose cp mailer:/data/qr.png ./qr.png
```

Откройте файл или отсканируйте код из терминала телефоном, на котором живёт тестовый WhatsApp. Когда статус станет `WORKING`, сессия готова.

Проверка, что данные пережили перезапуск:

```bash
docker compose restart
docker compose exec mailer python -m broadcast session status
```

В выводе сессия `default` снова `WORKING`, вебхук на месте, строки стоп-листа те же.

## Импорт и отправка

Колонки: `Lead Name` (также принимаются `name` и `имя`) и `Phone` (также `phone`, `телефон`, `mobile`). Телефон может быть числом Excel без `+` или строкой с `+`. Одинаковый номер схлопывается в один контакт. Пустое имя не затирает уже найденное. Два разных имени остаются в сводке, в контакт берётся первое.

Шаблон — `templates/message.en.txt`. В текст подставляется `{name}`. Если имени нет, начало `Hello, {name}!` заменяется на `Hello!`. Файл можно менять без правки кода. Фразы ответов — `phrases/replies.txt`.

```bash
docker compose cp leads.xlsx mailer:/data/leads.xlsx
docker compose exec mailer python -m broadcast import /data/leads.xlsx
docker compose exec mailer python -m broadcast send --campaign <id из импорта>
```

Импорт только печатает сводку и предпросмотр. Сообщение уходит отдельной командой `send` и только если номер есть в `ALLOWLIST`.

Между сообщениями пауза `SEND_DELAY_SECONDS`. Повторный `send` той же кампании пропускает `sending`, `accepted`, `delivered` и `needs_review`.

Учёт:

- перед запросом в WAHA в одной транзакции пишется `sending`, пара `(campaign_id, phone)` уникальна;
- id в ответе WAHA — это `accepted`, ещё не доставка;
- явная ошибка клиента — `failed`, такой номер можно повторить;
- таймаут, обрыв и ответ 5xx — `needs_review`, сами не повторяются;
- два одновременных `send` ждут один файловый замок, поэтому живую отправку второй процесс не перехватывает;
- строка, оставшаяся в `sending` после падения, при следующем запуске становится `needs_review` и сама не повторяется.

«Доставлено» ставится только когда приходит `message.ack` со значением не ниже `DEVICE` (`ack` 2, 3 или 4). `SERVER` (`ack` 1) доставкой не считается.

В WAHA уходит `chatId`, который вернул `GET /api/contacts/check-exists`, а не собранный вручную адрес.

## Ответы

Вебхук уже запущен в контейнере `mailer`. Свои исходящие и группы пропускаются. Входящий текст сначала пишется в SQLite по id сообщения WAHA. Повтор того же id не создаёт вторую строку и второе уведомление в Telegram.

`Stop`, `No`, `Unsubscribe` и фразы из файла попадают в постоянный стоп-лист. Он проверяется и в новой кампании, непосредственно перед каждым `sendText`.

Если отказ пришёл с `@lid`, а `GET /api/default/lids/{lid}` вернул `pn: null`, отказ хранится по этому `@lid`, и следующая команда `send` ничего не отправляет, пока идентификатор не сопоставлен:

```bash
docker compose exec mailer python -m broadcast resolve-lid 555@lid +971501111111
```

После сопоставления этот номер остаётся в стоп-листе, остальные номера из `ALLOWLIST` снова можно отправлять.

`Yes` уходит в Telegram только если отправитель есть среди получателей нашей кампании. Сначала строка в базе, затем сообщение боту. Если Telegram недоступен, ответ остаётся со статусом `pending`, а повтор вебхука второе сообщение не шлёт.

## Приёмка на VPS

1. Первый номер получает текст со своим именем, отвечает Yes, в Telegram приходит одно уведомление.
2. Второй отвечает Stop. `docker compose restart`. Новая кампания этому номеру ничего не отправляет.
3. Одна кампания, запущенная двумя командами `send` одновременно, доставляет сообщение один раз.

Живой WhatsApp с машины разработчика этой сборкой не вызывается. QR и два номера проверяются на VPS.

## Алерты

Тот же `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID`, что и для Yes. Отдельный чат не нужен.

- Событие `session.status`: алерт при `FAILED` / `STOPPED`, одно сообщение при возврате в `WORKING`.
- Команда `send`: алерт только если есть `failed` или `needs_review`.
- Команда `health`: ping WAHA + статус сессии; алерт при смене состояния (файл `/data/alert_state.json`).

Проверка вручную:

```bash
docker compose -p waha-broadcast exec mailer python -m broadcast health
```

На VPS cron каждые 5 минут (только этот стек):

```bash
*/5 * * * * cd /opt/waha-broadcast && docker compose -p waha-broadcast exec -T mailer python -m broadcast health >> /var/log/waha-broadcast-health.log 2>&1
```

Рассылку по лидам лучше запускать в **будни**. Массовый прогон по выходным в первой версии не рекомендуем.

## Тесты

Локально, без WhatsApp и без Docker:

```bash
cd waha-broadcast
python -m pip install -r requirements-dev.txt
python -m pytest
```

Проверяются импорт `Lead Name` (число и строка с `+` дают один контакт), шаблон, два параллельных `send`, таймаут и 5xx, стоп по `@lid` с `pn: null`, повтор вебхука Yes и QR, в котором сырое `value` не печатается.
