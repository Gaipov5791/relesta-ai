import { createFileRoute, Link } from "@tanstack/react-router";
import { StorefrontFrame } from "@/components/storefront-page";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Доля риска — Грузия и Занзибар" },
      {
        name: "description",
        content: "Два направления: апартаменты у моря в Грузии и на Занзибаре. Разбор рисков и связь с риэлтором. Это не инвестиционная рекомендация.",
      },
      { property: "og:title", content: "Доля риска — Грузия и Занзибар" },
      { property: "og:description", content: "Подборка объектов, разбор рисков и сопровождение сделки." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  return (
    <StorefrontFrame>
      <h1 className="max-w-3xl font-display text-4xl leading-tight md:text-5xl">
        Грузия и Занзибар. Сначала риски, потом объект.
      </h1>
      <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        Русскоязычная страница для тех, кто смотрит квартиру у моря. Цены — только по прайсу застройщика с датой. Доходность не обещаем.
      </p>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <Link to="/georgia" className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-display text-3xl">Грузия</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Батуми и Кобулети. Новостройки, реестр и условия оплаты.</p>
        </Link>
        <Link to="/zanzibar" className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-display text-3xl">Занзибар</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Апартаменты и виллы. Аренда земли, ZIPA и что проверить до оплаты.</p>
        </Link>
      </div>
    </StorefrontFrame>
  );
}
