import { createFileRoute } from "@tanstack/react-router";
import { WorkspacePage } from "@/components/workspace-page";
export const Route = createFileRoute("/_authenticated/leads")({
  head: () => ({
    meta: [
      { title: "Лиды — Relesta AI" },
      { name: "description", content: "Лиды в рабочем пространстве Relesta AI." },
      { property: "og:title", content: "Лиды — Relesta AI" },
      { property: "og:description", content: "Лиды в рабочем пространстве Relesta AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <WorkspacePage section="leads" />,
});
