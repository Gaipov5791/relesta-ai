import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { directions } from "./directions";
import {
  countryOf,
  directionOf,
  sitemapXml,
  slugIdPrefix,
  telegramLink,
  toPublicCard,
  whatsappLink,
  type CatalogRow,
  type DirectionSlug,
  type PublicCard,
  type PublicCountry,
} from "./storefront";

const columns =
  "id,title,city,location,developer,currency,price,completion,installment,photo_urls,video_urls,source_notes,country_code,status";

function contacts(direction: DirectionSlug) {
  return {
    telegram: telegramLink(direction),
    whatsapp: whatsappLink(process.env["PUBLIC_WHATSAPP_E164"], direction),
  };
}

export async function readPublicDirection(country: PublicCountry) {
  const direction = directionOf(country);
  try {
    const { data, error } = await supabaseAdmin
      .from("objects")
      .select(columns)
      .eq("country_code", country)
      .neq("status", "archived")
      .order("title");
    if (error) throw error;
    const cards = (data ?? [])
      .map((row) => toPublicCard(row as CatalogRow))
      .filter((card): card is PublicCard => card !== null);
    return { cards, unavailable: false, ...contacts(direction) };
  } catch (error) {
    console.error("storefront catalog", error);
    return { cards: [] as PublicCard[], unavailable: true, ...contacts(direction) };
  }
}

export async function readPublicObject(direction: DirectionSlug, slug: string) {
  const country = countryOf(direction);
  const prefix = slugIdPrefix(slug);
  const page = await readPublicDirection(country);
  const card = prefix ? (page.cards.find((item) => item.slug === slug) ?? null) : null;
  return { card, ...contacts(direction) };
}

export async function readSitemap(origin: string) {
  const [georgia, zanzibar] = await Promise.all([readPublicDirection("GE"), readPublicDirection("TZ")]);
  const paths = [
    "/",
    "/georgia",
    "/zanzibar",
    "/privacy",
    ...georgia.cards.map((card) => `/georgia/${card.slug}`),
    ...zanzibar.cards.map((card) => `/zanzibar/${card.slug}`),
  ];
  return sitemapXml(origin.replace(/\/$/, ""), paths);
}

export function directionCopy(direction: DirectionSlug) {
  return directions[direction];
}
