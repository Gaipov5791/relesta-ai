import { createFileRoute } from "@tanstack/react-router";
import { BroadcastsPage } from "@/components/broadcasts-page";

export const Route = createFileRoute("/_authenticated/broadcasts")({
  head: () => ({
    meta: [
      { title: "Рассылка — Relesta AI" },
      {
        name: "description",
        content:
          "Входящие диалоги, текстовые ответы и WhatsApp-кампании в рабочем пространстве Relesta AI.",
      },
      { property: "og:title", content: "Рассылка — Relesta AI" },
      {
        property: "og:description",
        content:
          "Входящие диалоги, текстовые ответы и WhatsApp-кампании в рабочем пространстве Relesta AI.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BroadcastsPage,
});
