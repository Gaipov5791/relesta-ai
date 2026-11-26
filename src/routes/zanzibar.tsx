import { createFileRoute } from "@tanstack/react-router";
import { DirectionPage } from "@/components/storefront-page";
import { directions } from "@/lib/directions";
import { loadPublicDirection } from "@/lib/storefront.functions";

export const Route = createFileRoute("/zanzibar")({
  loader: () => loadPublicDirection({ data: { direction: "zanzibar" } }),
  head: () => ({
    meta: [
      { title: "Занзибар — Доля риска" },
      { name: "description", content: directions.zanzibar.description },
      { property: "og:title", content: "Занзибар — Доля риска" },
      { property: "og:description", content: directions.zanzibar.description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ZanzibarPage,
});

function ZanzibarPage() {
  const data = Route.useLoaderData();
  return <DirectionPage copy={directions.zanzibar} data={data} />;
}
