import { createFileRoute } from "@tanstack/react-router";
import { WorkspacePage } from "@/components/workspace-page";
export const Route = createFileRoute("/_authenticated/pipeline")({
  head: () => ({
    meta: [
      { title: "Конвейер — Relesta AI" },
      { name: "description", content: "Конвейер в рабочем пространстве Relesta AI." },
      { property: "og:title", content: "Конвейер — Relesta AI" },
      { property: "og:description", content: "Конвейер в рабочем пространстве Relesta AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <WorkspacePage section="pipeline" />,
});
