import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import type { DirectionCopy } from "@/lib/directions";
import type { PublicCard } from "@/lib/storefront";

export type DirectionData = {
  cards: PublicCard[];
  unavailable: boolean;
  telegram: string;
  whatsapp: string | null;
};

const disclaimer =
  "Это не инвестиционная рекомендация. Цены указаны по данным застройщика и только вместе с датой прайса. Продажу ведёт риэлтор-партнёр Светлана Шель, RealtyAbroad.";

export function StorefrontFrame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4">
          <Link to="/" className="font-display text-2xl leading-none">
            Доля риска
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            <Link to="/georgia" className="hover:text-primary">
              Грузия
            </Link>
            <Link to="/zanzibar" className="hover:text-primary">
              Занзибар
            </Link>
            <Link to="/dashboard" className="text-muted-foreground hover:text-primary">
              Команде
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-10">{children}</main>
      <footer className="border-t border-border">
        <div className="mx-auto max-w-5xl space-y-3 px-4 py-8 text-sm leading-relaxed text-muted-foreground">
          <p>{disclaimer}</p>
          <p>
            Канал «Доля риска» разбирает риски. Сделку ведёт Светлана Шель, RealtyAbroad.
          </p>
          <p>
            <Link to="/privacy" className="underline">
              Политика конфиденциальности
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}

function ContactButtons({ telegram, whatsapp }: { telegram: string; whatsapp: string | null }) {
  return (
    <div className="mt-6 flex flex-col gap-3 sm:flex-row">
      <a
        href={telegram}
        className="inline-flex h-12 items-center justify-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground"
      >
        Написать в Telegram
      </a>
      {whatsapp ? (
        <a
          href={whatsapp}
          className="inline-flex h-12 items-center justify-center rounded-lg border border-border bg-card px-5 text-sm font-medium"
        >
          Написать в WhatsApp
        </a>
      ) : null}
    </div>
  );
}

function RegistryMark({ registry }: { registry: PublicCard["registry"] }) {
  return (
    <span className={registry === "verified" ? "text-ok" : "text-wait"}>
      {registry === "verified" ? "Проверен по реестру" : "Риск: проверка не закрыта"}
    </span>
  );
}

export function CatalogCard({ card, href }: { card: PublicCard; href: string }) {
  return (
    <article className="overflow-hidden rounded-xl border border-border bg-card">
      {card.photo ? (
        <img src={card.photo} alt={card.title} width={800} height={600} loading="lazy" className="aspect-[4/3] w-full object-cover" />
      ) : (
        <div className="aspect-[4/3] bg-muted" />
      )}
      <div className="space-y-2 p-4">
        <h3 className="font-display text-2xl leading-tight">
          <a href={href}>{card.title}</a>
        </h3>
        <p className="text-sm text-muted-foreground">{[card.city, card.location].filter(Boolean).join(" · ")}</p>
        <p className="text-sm">{card.priceLabel}</p>
        <p className="text-sm">
          <RegistryMark registry={card.registry} />
        </p>
      </div>
    </article>
  );
}

export function DirectionPage({ copy, data }: { copy: DirectionCopy; data: DirectionData }) {
  const list = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: copy.title,
    itemListElement: data.cards.map((card, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: card.title,
      url: `/${copy.slug}/${card.slug}`,
    })),
  };
  return (
    <StorefrontFrame>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(list) }} />
      <p className="text-sm text-primary">{copy.name}</p>
      <h1 className="mt-2 max-w-3xl font-display text-4xl leading-tight md:text-5xl">{copy.hero}</h1>
      <ContactButtons telegram={data.telegram} whatsapp={data.whatsapp} />
      <section className="mt-12">
        <h2 className="font-display text-3xl">Почему это направление</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {copy.why.map((item) => (
            <article key={item.title} className="rounded-xl border border-border bg-card p-4">
              <h3 className="font-medium">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
            </article>
          ))}
        </div>
        <p className="mt-4 text-sm">
          <a href={copy.source.href} className="underline" rel="noreferrer">
            {copy.source.label}
          </a>
        </p>
      </section>
      <section className="mt-12">
        <h2 className="font-display text-3xl">Каталог</h2>
        {data.unavailable ? (
          <p className="mt-4 text-sm text-muted-foreground">Каталог сейчас не открылся. Написать в Telegram можно сразу.</p>
        ) : data.cards.length === 0 ? (
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            В каталоге пока нет объектов с датой прайса и статусом проверки. Карточка появляется, когда команда отмечает её для витрины.
          </p>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {data.cards.map((card) => (
              <CatalogCard key={card.slug} card={card} href={`/${copy.slug}/${card.slug}`} />
            ))}
          </div>
        )}
      </section>
      <section className="mt-12">
        <h2 className="font-display text-3xl">Риски и как их проверить</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed">
          {copy.risks.map((risk) => (
            <li key={risk}>{risk}</li>
          ))}
        </ul>
      </section>
      <section className="mt-12">
        <h2 className="font-display text-3xl">Как проходит сделка</h2>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-relaxed">
          {copy.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>
      <section className="mt-12">
        <h2 className="font-display text-3xl">Кто продаёт</h2>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed">
          Сделку ведёт риэлтор-партнёр Светлана Шель, RealtyAbroad. Канал «Доля риска» объясняет риски страны и объекта. Канал не принимает оплату и не заменяет договор с застройщиком.
        </p>
      </section>
      <section className="mt-12">
        <h2 className="font-display text-3xl">Вопросы</h2>
        <div className="mt-4 divide-y border-y">
          {copy.faq.map((item) => (
            <article key={item.q} className="py-4">
              <h3 className="font-medium">{item.q}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
            </article>
          ))}
        </div>
      </section>
    </StorefrontFrame>
  );
}

function ConstructionVideo({ src }: { src: string }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" className="mt-4 h-12 rounded-lg border border-border px-4 text-sm" onClick={() => setOpen(true)}>
        Смотреть видео стройки
      </button>
    );
  }
  return <video src={src} controls playsInline preload="none" className="mt-4 max-h-[480px] w-full rounded-xl bg-muted" />;
}

export function ObjectPage({ card, data }: { card: PublicCard; data: Pick<DirectionData, "telegram" | "whatsapp"> }) {
  const place = card.country === "GE" ? "Грузия" : "Занзибар";
  return (
    <StorefrontFrame>
      <Link to={card.country === "GE" ? "/georgia" : "/zanzibar"} className="text-sm text-primary">
        ← {place}
      </Link>
      <h1 className="mt-3 font-display text-4xl leading-tight">{card.title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{[card.city, card.location, card.developer].filter(Boolean).join(" · ")}</p>
      {card.photo ? (
        <img src={card.photo} alt={card.title} width={1200} height={900} className="mt-6 aspect-[4/3] w-full rounded-xl object-cover" />
      ) : null}
      {card.video ? <ConstructionVideo src={card.video} /> : null}
      <dl className="mt-6 divide-y border-y text-sm">
        <div className="grid gap-1 py-3 sm:grid-cols-[180px_1fr]">
          <dt className="text-muted-foreground">Цена</dt>
          <dd>{card.priceLabel}</dd>
        </div>
        <div className="grid gap-1 py-3 sm:grid-cols-[180px_1fr]">
          <dt className="text-muted-foreground">Оплата</dt>
          <dd>{card.installment || "Условия оплаты нужно сверять с договором застройщика."}</dd>
        </div>
        <div className="grid gap-1 py-3 sm:grid-cols-[180px_1fr]">
          <dt className="text-muted-foreground">Срок сдачи</dt>
          <dd>{card.completion || "Срок нужно сверять с договором."}</dd>
        </div>
        <div className="grid gap-1 py-3 sm:grid-cols-[180px_1fr]">
          <dt className="text-muted-foreground">Проверка</dt>
          <dd>
            <RegistryMark registry={card.registry} />
          </dd>
        </div>
      </dl>
      <ContactButtons telegram={data.telegram} whatsapp={data.whatsapp} />
    </StorefrontFrame>
  );
}
