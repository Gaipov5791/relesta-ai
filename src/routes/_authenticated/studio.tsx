import { createFileRoute } from "@tanstack/react-router";
import { WorkspacePage } from "@/components/workspace-page";
export const Route = createFileRoute("/_authenticated/studio")({
  head: () => ({
    meta: [
      { title: "AI-студия — Relesta AI" },
      { name: "description", content: "AI-студия в рабочем пространстве Relesta AI." },
      { property: "og:title", content: "AI-студия — Relesta AI" },
      { property: "og:description", content: "AI-студия в рабочем пространстве Relesta AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <WorkspacePage section="studio" />,
});
