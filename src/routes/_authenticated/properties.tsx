import { createFileRoute } from "@tanstack/react-router";
import { WorkspacePage } from "@/components/workspace-page";
export const Route = createFileRoute("/_authenticated/properties")({
  head: () => ({
    meta: [
      { title: "Объекты — Relesta AI" },
      { name: "description", content: "Объекты в рабочем пространстве Relesta AI." },
      { property: "og:title", content: "Объекты — Relesta AI" },
      { property: "og:description", content: "Объекты в рабочем пространстве Relesta AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <WorkspacePage section="properties" />,
});
