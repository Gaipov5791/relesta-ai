import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Relesta AI — конвейер постов и атрибуция лидов" },
      {
        name: "description",
        content:
          "Контент-фабрика зарубежной недвижимости: генерация RU/EN, апрув в Telegram, лиды в CRM.",
      },
      { property: "og:title", content: "Relesta AI — конвейер постов и атрибуция лидов" },
      {
        property: "og:description",
        content:
          "Контент-фабрика зарубежной недвижимости: генерация RU/EN, апрув в Telegram, лиды в CRM.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/dashboard" });
  },
});
