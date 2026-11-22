import { createFileRoute } from "@tanstack/react-router";
import { WorkspacePage } from "@/components/workspace-page";
export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Дашборд — Relesta AI" },
      { name: "description", content: "Дашборд в рабочем пространстве Relesta AI." },
      { property: "og:title", content: "Дашборд — Relesta AI" },
      { property: "og:description", content: "Дашборд в рабочем пространстве Relesta AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <WorkspacePage section="dashboard" />,
});
