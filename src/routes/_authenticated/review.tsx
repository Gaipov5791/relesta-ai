import { createFileRoute } from "@tanstack/react-router";
import { WorkspacePage } from "@/components/workspace-page";
export const Route = createFileRoute("/_authenticated/review")({
  head: () => ({
    meta: [
      { title: "На проверке — Relesta AI" },
      { name: "description", content: "На проверке в рабочем пространстве Relesta AI." },
      { property: "og:title", content: "На проверке — Relesta AI" },
      { property: "og:description", content: "На проверке в рабочем пространстве Relesta AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <WorkspacePage section="review" />,
});
