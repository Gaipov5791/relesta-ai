import { createFileRoute } from "@tanstack/react-router";
import { ContentWorkspace } from "@/components/content/content-workspace";
import { boardQuery } from "@/components/pipeline/data";
export const Route = createFileRoute("/_authenticated/calendar")({
  loader: ({ context }) => context.queryClient.ensureQueryData(boardQuery),
  head: () => ({
    meta: [
      { title: "Календарь публикаций — Relesta AI" },
      {
        name: "description",
        content:
          "Месячный календарь Telegram-публикаций Relesta AI, перенос времени и контроль согласования.",
      },
      { property: "og:title", content: "Календарь публикаций — Relesta AI" },
      {
        property: "og:description",
        content:
          "Месячный календарь Telegram-публикаций Relesta AI, перенос времени и контроль согласования.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ContentWorkspace section="calendar" />,
});
