import { createFileRoute } from "@tanstack/react-router";
import { WorkspacePage } from "@/components/workspace-page";
export const Route = createFileRoute("/_authenticated/analytics")({
  head: () => ({
    meta: [
      { title: "Аналитика — Relesta AI" },
      { name: "description", content: "Аналитика в рабочем пространстве Relesta AI." },
      { property: "og:title", content: "Аналитика — Relesta AI" },
      { property: "og:description", content: "Аналитика в рабочем пространстве Relesta AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <WorkspacePage section="analytics" />,
});
