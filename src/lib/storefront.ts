import { BOT_USERNAME, formatPrice } from "./format";
import { isAssetPath } from "./media";

export const publicCountries = ["GE", "TZ"] as const;
export type PublicCountry = (typeof publicCountries)[number];
export type DirectionSlug = "georgia" | "zanzibar";
export type RegistryStatus = "unchecked" | "risk" | "verified";

export type StorefrontMeta = {
  priceAsOf: string | null;
  registry: RegistryStatus;
  listed: boolean;
  photoConsent: boolean;
};

export type CatalogRow = {
  id: string;
  title: string;
  city: string;
  location: string;
  developer: string;
  currency: string;
  price: number;
  completion: string;
  installment: string;
  photo_urls: string[];
  video_urls: string[];
  source_notes: string;
  country_code: string;
  status: string;
};

export type PublicCard = {
  slug: string;
  title: string;
  city: string;
  location: string;
  developer: string;
  completion: string;
  installment: string;
  priceLabel: string;
  price: number;
  currency: string;
  registry: "verified" | "risk";
  photo: string | null;
  video: string | null;
  country: PublicCountry;
};

const emptyMeta: StorefrontMeta = { priceAsOf: null, registry: "unchecked", listed: false, photoConsent: false };

export function directionOf(country: PublicCountry): DirectionSlug {
  return country === "GE" ? "georgia" : "zanzibar";
}

export function countryOf(direction: DirectionSlug): PublicCountry {
  return direction === "georgia" ? "GE" : "TZ";
}

export function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function asRegistry(value: unknown): RegistryStatus {
  return value === "risk" || value === "verified" ? value : "unchecked";
}

export function readStorefront(notes: string): StorefrontMeta {
  try {
    const parsed: unknown = JSON.parse(notes);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || !("storefront" in parsed)) return emptyMeta;
    const raw = (parsed as { storefront?: unknown }).storefront;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return emptyMeta;
    const record = raw as Record<string, unknown>;
    const priceAsOf = typeof record["price_as_of"] === "string" && isIsoDate(record["price_as_of"]) ? record["price_as_of"] : null;
    return {
      priceAsOf,
      registry: asRegistry(record["registry"]),
      listed: record["listed"] === true,
      photoConsent: record["photo_consent"] === true,
    };
  } catch {
    return emptyMeta;
  }
}

export function writeStorefront(notes: string, meta: StorefrontMeta) {
  let base: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(notes);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) base = { ...(parsed as Record<string, unknown>) };
    else base = notes.trim() ? { ru: notes, en: notes } : { ru: "", en: "" };
  } catch {
    base = notes.trim() ? { ru: notes, en: notes } : { ru: "", en: "" };
  }
  base["storefront"] = {
    price_as_of: meta.priceAsOf && isIsoDate(meta.priceAsOf) ? meta.priceAsOf : null,
    registry: asRegistry(meta.registry),
    listed: meta.listed === true,
    photo_consent: meta.photoConsent === true,
  };
  return JSON.stringify(base);
}

export function canPublish(meta: StorefrontMeta, price: number, country: string) {
  if (country !== "GE" && country !== "TZ") return false;
  if (!meta.listed || price <= 0 || !meta.priceAsOf || !isIsoDate(meta.priceAsOf)) return false;
  return meta.registry === "verified" || meta.registry === "risk";
}

export function publicSlug(title: string, id: string) {
  const ascii = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${ascii || "object"}-${id.replace(/-/g, "").slice(0, 8)}`;
}

export function slugIdPrefix(slug: string) {
  const match = /-([a-f0-9]{8})$/.exec(slug);
  return match?.[1] ?? null;
}

export function priceAsOfLabel(price: number, currency: string, isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  const formatted = new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1)));
  return `По данным застройщика, прайс от ${formatted}: ${formatPrice(price, currency, "ru")}`;
}

function publicAsset(paths: string[]) {
  return paths.find((path) => isAssetPath(path)) ?? null;
}

export function toPublicCard(row: CatalogRow): PublicCard | null {
  if (row.status === "archived") return null;
  if (row.country_code !== "GE" && row.country_code !== "TZ") return null;
  const meta = readStorefront(row.source_notes);
  if (!canPublish(meta, Number(row.price), row.country_code) || !meta.priceAsOf) return null;
  if (meta.registry !== "verified" && meta.registry !== "risk") return null;
  return {
    slug: publicSlug(row.title, row.id),
    title: row.title,
    city: row.city,
    location: row.location,
    developer: row.developer,
    completion: row.completion,
    installment: row.installment,
    priceLabel: priceAsOfLabel(Number(row.price), row.currency, meta.priceAsOf),
    price: Number(row.price),
    currency: row.currency,
    registry: meta.registry,
    photo: meta.photoConsent ? publicAsset(row.photo_urls) : null,
    video: meta.photoConsent ? publicAsset(row.video_urls) : null,
    country: row.country_code,
  };
}

export function telegramLink(direction: DirectionSlug) {
  const start = direction === "georgia" ? "land_ge" : "land_tz";
  return `https://t.me/${BOT_USERNAME}?start=${start}`;
}

export function whatsappLink(raw: string | undefined, direction: DirectionSlug) {
  const digits = (raw ?? "").replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) return null;
  const text = direction === "georgia" ? "Здравствуйте! Пишу со страницы Грузия." : "Здравствуйте! Пишу со страницы Занзибар.";
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function sitemapXml(origin: string, paths: string[]) {
  const urls = paths
    .map((path) => `  <url><loc>${origin}${path.replace(/&/g, "&amp;")}</loc></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
