import { createFileRoute } from "@tanstack/react-router";
import { WorkspacePage } from "@/components/workspace-page";
export const Route = createFileRoute("/_authenticated/media")({
  head: () => ({
    meta: [
      { title: "Медиатека — Relesta AI" },
      { name: "description", content: "Медиатека в рабочем пространстве Relesta AI." },
      { property: "og:title", content: "Медиатека — Relesta AI" },
      { property: "og:description", content: "Медиатека в рабочем пространстве Relesta AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <WorkspacePage section="media" />,
});
