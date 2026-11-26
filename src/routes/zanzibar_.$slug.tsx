import { createFileRoute } from "@tanstack/react-router";
import { ObjectPage, StorefrontFrame } from "@/components/storefront-page";
import { loadPublicObject } from "@/lib/storefront.functions";

export const Route = createFileRoute("/zanzibar_/$slug")({
  loader: ({ params }) => loadPublicObject({ data: { direction: "zanzibar", slug: params.slug } }),
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData?.card ? `${loaderData.card.title} — Занзибар` : "Объект не найден" },
      { name: "description", content: loaderData?.card?.priceLabel ?? "Объект не опубликован." },
      { property: "og:title", content: loaderData?.card?.title ?? "Объект не найден" },
      { property: "og:description", content: loaderData?.card?.priceLabel ?? "Объект не опубликован." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ZanzibarObjectPage,
});

function ZanzibarObjectPage() {
  const data = Route.useLoaderData();
  if (!data.card) {
    return (
      <StorefrontFrame>
        <h1 className="font-display text-4xl">Объект не опубликован</h1>
        <p className="mt-3 text-sm text-muted-foreground">На витрине его нет: нет даты прайса или он не отмечен для показа.</p>
      </StorefrontFrame>
    );
  }
  return <ObjectPage card={data.card} data={data} />;
}
