import { createFileRoute } from "@tanstack/react-router";
import { DirectionPage } from "@/components/storefront-page";
import { directions } from "@/lib/directions";
import { loadPublicDirection } from "@/lib/storefront.functions";

export const Route = createFileRoute("/georgia")({
  loader: () => loadPublicDirection({ data: { direction: "georgia" } }),
  head: () => ({
    meta: [
      { title: "Грузия — Доля риска" },
      { name: "description", content: directions.georgia.description },
      { property: "og:title", content: "Грузия — Доля риска" },
      { property: "og:description", content: directions.georgia.description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: GeorgiaPage,
});

function GeorgiaPage() {
  const data = Route.useLoaderData();
  return <DirectionPage copy={directions.georgia} data={data} />;
}
