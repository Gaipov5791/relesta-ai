import { createFileRoute } from "@tanstack/react-router";
import { WorkspacePage } from "@/components/workspace-page";
export const Route = createFileRoute("/_authenticated/calendar")({
  head: () => ({
    meta: [
      { title: "Календарь публикаций — Relesta AI" },
      { name: "description", content: "Календарь публикаций в рабочем пространстве Relesta AI." },
      { property: "og:title", content: "Календарь публикаций — Relesta AI" },
      {
        property: "og:description",
        content: "Календарь публикаций в рабочем пространстве Relesta AI.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <WorkspacePage section="calendar" />,
});
