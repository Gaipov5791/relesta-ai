import { createFileRoute } from "@tanstack/react-router";
import { ContentWorkspace } from "@/components/content/content-workspace";
import { boardQuery } from "@/components/pipeline/data";
export const Route = createFileRoute("/_authenticated/studio")({
  loader: ({ context }) => context.queryClient.ensureQueryData(boardQuery),
  head: () => ({
    meta: [
      { title: "AI-студия — Relesta AI" },
      {
        name: "description",
        content: "Четыре формата публикаций о недвижимости, генерация RU/EN и Telegram-превью.",
      },
      { property: "og:title", content: "AI-студия — Relesta AI" },
      {
        property: "og:description",
        content: "Четыре формата публикаций о недвижимости, генерация RU/EN и Telegram-превью.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ContentWorkspace section="studio" />,
});
