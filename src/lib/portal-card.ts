import { portalFeedEnabled } from "./compliance";
import { isAssetPath } from "./media";
import { omitSalesLanguage } from "./publication-pack";
import {
  canPublish,
  directionOf,
  readStorefront,
  toPublicCard,
  type CatalogRow,
} from "./storefront";

export const portalNames = ["Realting", "Prian", "Homesoverseas"] as const;
export const portalSeller = "Светлана Шель, RealtyAbroad";

export type PortalGap = "country" | "catalog" | "consent" | "photo" | "claim";

export type PortalCard =
  | { ready: false; gaps: PortalGap[]; feed: false }
  | {
      ready: true;
      feed: false;
      title: string;
      priceLabel: string;
      photo: string;
      link: string;
      clipboard: string;
    };

const claim =
  /доходност|окупаем|рост\p{L}*\s+цен|последн\p{L}*\s+юнит|%\s*годовых|\broi\b|\byield\b|rental return|passive income|capital growth|price growth|last units/iu;

function namesObject(row: CatalogRow) {
  return [row.title, row.city, row.location, row.developer].some((part) => claim.test(part));
}

export function portalGaps(row: CatalogRow): PortalGap[] {
  const meta = readStorefront(row.source_notes);
  const gaps: PortalGap[] = [];
  if (row.status === "archived" || (row.country_code !== "GE" && row.country_code !== "TZ")) gaps.push("country");
  if (!canPublish(meta, Number(row.price), row.country_code)) gaps.push("catalog");
  if (!meta.photoConsent) gaps.push("consent");
  if (!row.photo_urls.some((path) => isAssetPath(path))) gaps.push("photo");
  if (namesObject(row)) gaps.push("claim");
  return gaps;
}

export function buildPortalCard(row: CatalogRow, origin: string): PortalCard {
  const gaps = portalGaps(row);
  if (gaps.length > 0) return { ready: false, gaps, feed: portalFeedEnabled };
  const card = toPublicCard(row);
  if (!card?.photo || !card.priceLabel) return { ready: false, gaps: ["catalog"], feed: false };
  const photo = new URL(card.photo, origin).href;
  const link = new URL(`/${directionOf(card.country)}/${card.slug}`, origin);
  link.searchParams.set("utm_source", "portal");
  link.searchParams.set("utm_medium", "manual");
  const completion = omitSalesLanguage(row.completion);
  const installment = omitSalesLanguage(row.installment);
  const registry = card.registry === "verified" ? "Проверен по реестру" : "Риск: проверка не закрыта";
  const blocks = [
    portalNames.join("\n"),
    card.title,
    [card.city, card.location].filter(Boolean).join(" · "),
    card.developer,
    card.priceLabel,
    completion,
    installment,
    registry,
    photo,
    link.href,
    `Кто продаёт: ${portalSeller}`,
    "Это не инвестиционная рекомендация.",
  ];
  return {
      ready: true,
      feed: portalFeedEnabled,
    title: card.title,
    priceLabel: card.priceLabel,
    photo,
    link: link.href,
    clipboard: blocks.filter((block) => block.trim()).join("\n\n"),
  };
}
