import { createFileRoute } from "@tanstack/react-router";
import { StorefrontFrame } from "@/components/storefront-page";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Политика конфиденциальности — Доля риска" },
      { name: "description", content: "Страницы не ставят аналитические cookie и не собирают заявки, пока сбор контактов выключен." },
      { property: "og:title", content: "Политика конфиденциальности — Доля риска" },
      { property: "og:description", content: "Без аналитических cookie и без формы заявки." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <StorefrontFrame>
      <h1 className="font-display text-4xl">Политика конфиденциальности</h1>
      <div className="mt-6 max-w-2xl space-y-4 text-sm leading-relaxed">
        <p>Страницы Грузии и Занзибара не ставят cookie аналитики и не подключают сторонние счётчики. Баннер согласия не нужен, потому что таких cookie нет.</p>
        <p>Формы заявки на сайте нет. Номер телефона с этих страниц не сохраняется. Кнопки открывают Telegram или WhatsApp, и дальше переписку обрабатывает сам мессенджер.</p>
        <p>Сбор заявок и передача контакта риэлтору-партнёру включаются отдельно, только после договора. Пока этот переключатель выключен, бот просит написать вопрос текстом и не сохраняет телефон.</p>
        <p>Если вы уже отправили сообщение или номер в переписке и хотите его удалить, напишите об этом в тот же чат. Партнёр, который ведёт сделку, — Светлана Шель, RealtyAbroad.</p>
      </div>
    </StorefrontFrame>
  );
}
