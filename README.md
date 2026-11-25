# Relesta AI

Рабочее место команды по зарубежной недвижимости, не витрина для покупателей. Живой адрес: [relesta-ai.lovable.app](https://relesta-ai.lovable.app).

Стек: TanStack Start, React 19, Supabase под Lovable Cloud. Данные видит только член команды (`is_team_member`).

## Что уже работает

Боковое меню из пяти групп. Визуальный язык — Horizon, бумажная палитра и teal `#1E4F4A`.

- Обзор: дашборд.
- Инвентарь: объекты и юниты (Грузия, Занзибар, Таиланд), медиатека, импорт прайсов с датой источника.
- Контент: AI-студия черновиков RU/EN, очередь проверки, календарь.
- Продажи: лиды и аналитика.
- Система: каналы, команда, настройки.

Публикация наружу идёт в Telegram и только после живого апрува. Лид из поста приходит по ссылке `t.me/<bot>?start=p{postNumber}_{locale}`.

Дальше по плану: тестовый режим рассылки WhatsApp по базе партнёра и одна кнопка «Подтвердить» для Instagram, TikTok, YouTube и Pinterest. Боевая отправка не включена, пока нет ключа и подтверждённого согласия.

## Локальный запуск

Нужны Node.js и npm.

```sh
git clone <this-repository-url>
cd relesta-ai
npm i
cp .env.example .env
npm run dev
```

В `.env` только публичные настройки Supabase из Lovable. `SUPABASE_SERVICE_ROLE_KEY`, `LOVABLE_API_KEY` и `TELEGRAM_API_KEY` хранятся в секретах Lovable и в репозиторий не попадают.

## Lovable

Проект подключён к [Lovable](https://lovable.dev). Схему базы меняет Lovable, не ручные миграции в этом репозитории. Коммиты в связанную ветку возвращаются в редактор Lovable.

Продолжить разработку можно в [редакторе проекта](https://lovable.dev/projects/3495e8ae-9c04-4e99-ba4f-e9085be3b0f0).
