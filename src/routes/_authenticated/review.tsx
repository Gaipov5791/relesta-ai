import { createFileRoute } from "@tanstack/react-router";
import { ContentWorkspace } from "@/components/content/content-workspace";
import { boardQuery } from "@/components/pipeline/data";
export const Route = createFileRoute("/_authenticated/review")({
  loader: ({ context }) => context.queryClient.ensureQueryData(boardQuery),
  head: () => ({
    meta: [
      { title: "На проверке — Relesta AI" },
      {
        name: "description",
        content:
          "Очередь согласования публикаций Relesta AI: редактирование RU/EN, апрув и расписание.",
      },
      { property: "og:title", content: "На проверке — Relesta AI" },
      {
        property: "og:description",
        content:
          "Очередь согласования публикаций Relesta AI: редактирование RU/EN, апрув и расписание.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ContentWorkspace section="review" />,
});
