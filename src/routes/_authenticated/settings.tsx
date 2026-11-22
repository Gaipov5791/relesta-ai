import { createFileRoute } from "@tanstack/react-router";
import { WorkspacePage } from "@/components/workspace-page";
export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Настройки — Relesta AI" },
      { name: "description", content: "Настройки в рабочем пространстве Relesta AI." },
      { property: "og:title", content: "Настройки — Relesta AI" },
      { property: "og:description", content: "Настройки в рабочем пространстве Relesta AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <WorkspacePage section="settings" />,
});
