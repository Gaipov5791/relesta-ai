import { createFileRoute } from "@tanstack/react-router";
import { WorkspacePage } from "@/components/workspace-page";
export const Route = createFileRoute("/_authenticated/channels")({
  head: () => ({
    meta: [
      { title: "Каналы — Relesta AI" },
      { name: "description", content: "Каналы в рабочем пространстве Relesta AI." },
      { property: "og:title", content: "Каналы — Relesta AI" },
      { property: "og:description", content: "Каналы в рабочем пространстве Relesta AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <WorkspacePage section="channels" />,
});
