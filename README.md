# Relesta Ai

Я начинаю разработку нового приложения: "relesta-ai". Контент-фабрика зарубежной недвижимости: системно превращать материалы об объектах в регулярные посты на русском и английском, публиковать их в Telegram-канал после живого апрува и собирать обращения в CRM со сквозной атрибуцией. Архитектура: Fullstack на Lovable Cloud. Выбранный интерфейс: Конвейер постов и атрибуция лидов.

### Locked
- **Визуальное направление**: "Operations Pipeline" (Clean Operations Hub). Светлый интерфейс с высокой информационной плотностью (#F8FAFC), тонкие разделители (#E2E8F0), шрифт Inter Tight в паре с JetBrains Mono для ID постов и таймеров (#P-214, 04:12), бейджи статусов (янтарный - на проверке, изумрудный - опубликован, небесный - лид).
- **Макет главного экрана**:
  1. Шапка: Логотип Relesta AI, быстрые действия ("Создать объект", фильтр локаций "Грузия / Таиланд", переключатель языка UI RU/EN).
  2. Панель KPI: Сгенерировано (42), На апруве в TG (5), Опубликовано (28), Лидов из каналов (19), Конверсия в лид (3.8%).
  3. Канбан-пайплайн из 5 колонок:
     - "Новые объекты" (карточки объектов: страна, цена с валютой, доходность ROI %, фото, заметки риелтора).
     - "AI Генерация" (пакетная генерация постов 3 типов: Советы по инвестициям, Обзоры рынка, Каталог/листинг).
     - "На проверке в Telegram" (посты на согласовании, таймер ревью, переключатель RU/EN, счетчик правок, дисклеймер).
     - "Запланировано" (расписание публикаций в слоты каналов).
     - "Лиды и Атрибуция" (заявки из Telegram-бота со сквозной привязкой к ID поста #P-xxx, каналу, языку и нажатому CTA).
- **Архитектурный выбор**: Пользователь выбрал архитектуру Fullstack на Lovable Cloud вместо внешнего Express+Mongo в Cursor.
  Схема базы данных PostgreSQL:
  - `objects` (id, title, country_code, location, currency, price, yield_pct, status, photo_urls, source_notes, created_at)
  - `posts` (id, object_id, type, status, channel_id, scheduled_at, published_at, edit_count, disclaimer, created_at)
  - `post_translations` (id, post_id, locale, body, review_status, reviewed_by, reviewed_at)
  - `channels` (id, name, platform, locale, external_id, is_active)
  - `leads` (id, name, phone, object_id, status, source_channel_id, source_post_id, source_locale, source_cta, consent_at, created_at)
  - `templates` (id, type, locale, system_prompt, glossary_refs, version)
- **Двуязычность**: интерфейс и генерируемый контент поддерживают RU и EN с первого дня.
- **Атрибуция**: Telegram Deep Link формат `t.me/relesta_bot?start=p{postId}_{locale}` для фиксации источника лида.

### Open
- Полная серверная реализация на Lovable Cloud (Edge Functions для генерации через LLM, вебхук Telegram-бота на grammY, планировщик отложенного постинга).
- Адаптация канбана под мобильные устройства (переключение между колонками табами).
- Модальные окна для создания объекта, ручной правки постов с вкладками RU/EN и детального просмотра лида.
- Реалистичные стартовые демо-данные по недвижимости в Батуми (Грузия), чтобы можно было сразу тестировать сквозной флоу.
- Обработка состояний загрузки, генерации, пустых списков и ошибок сети.

build a real working app, not a clickable prototype; the screen and kit files show layout, content and look (a wireframe's, structure only) and are never code to copy. The screens are the moments the user designed, not the whole product. Before building, walk through each flow as its user would and design what the pictures leave out, as a product designer would for this product: the steps a flow needs to finish and how the app responds to what the user does, including the moments its users will actually run into, like waiting on something or finding nothing yet. Add nothing a user of this product would never meet, and keep an app the user wants simple, simple. Never leave a step the product's core flows need as "coming soon", unless the brief says the user chose to. Where such a step needs an outside service, build every part up to it and say in your reply what's left to connect. Fill product gaps only, never a look the design set: an added step reuses the UI kit's tokens, chrome and parts and the nearest designed screen's layout, with no new visual direction. Look at every screen's picture before writing code; design.md says which picture or sheet holds each screen. Open the UI kit's shells and parts HTML for the header, tab bar, composer and components, not only its tokens. Use each finished screen's copy exactly as design.md lists it; never invent copy for one. A wireframe under design.md's Wireframes gives structure only: build it in the design's look, as design.md says. The screens' photos are placeholders for the mockups only: replace every photo design.md lists with the user's own upload for it, else as design.md says (a photo without people re-composed with imagegen--edit_image from it as a reference, a photo of people generated from its brief and never from the photo), and ship no set photo or its URL. Build and check each screen at the canvas it was drawn at: phone 393×764, tablet landscape 1133×744, tablet portrait 744×1133, desktop 1280×832. After building, screenshot the app at those sizes and states, compare each finished screen with its picture, and fix every visual difference you didn't choose; check a wireframe's screen against its structure, never its grey look. End your reply with "Changed from the mockups": each deliberate change and why, and "Added beyond the mockups": each step, state or interaction you built that no screen shows.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://relesta-ai.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/3495e8ae-9c04-4e99-ba4f-e9085be3b0f0).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
