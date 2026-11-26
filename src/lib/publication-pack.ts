import { deepLink } from "./format";
import { isAssetPath } from "./media";
import { directionOf, readStorefront, toPublicCard, type CatalogRow, type PublicCountry } from "./storefront";

export const socialPlatforms = ["instagram", "threads", "tiktok", "youtube", "pinterest"] as const;
export type PackDestination = "telegram" | "landing" | "social";

const salesTypes = new Set(["investment", "lifestyle", "urgent", "listing"]);
const claim =
  /доходност|окупаем|рост\p{L}*\s+цен|последн\p{L}*\s+юнит|%\s*годовых|\broi\b|\byield\b|rental return|passive income|capital growth|price growth|last units/iu;
const buy =
  /купить|купите|забронир|успей|успейте|инвестируй|узнать цену|get the price|book now|buy now|last chance|специальн\p{L}*\s+предложен/iu;

export function destinationForPlatform(platform: string | null | undefined): PackDestination {
  const value = (platform ?? "").trim().toLowerCase();
  if (value === "landing" || value === "site" || value === "web") return "landing";
  if ((socialPlatforms as readonly string[]).includes(value)) return "social";
  return "telegram";
}

export function omitSalesLanguage(text: string) {
  const stripped = dropSentences(dropSentences(text, claim), buy).trim();
  if (!stripped || claim.test(stripped) || buy.test(stripped)) return "";
  return stripped;
}

export function dropSentences(text: string, pattern: RegExp) {
  return text
    .split(/\n+|(?<=[.!?…])\s+/)
    .map((part) => part.trim())
    .filter((part) => part && !pattern.test(part))
    .join("\n")
    .trim();
}

export type PackTranslation = {
  locale: string;
  title: string;
  body: string;
  review_status: string;
};

export type PackInput = {
  status: string;
  type: string;
  number: number;
  objectId: string | null;
  translations: PackTranslation[];
  disclaimer: string;
  photoPaths: string[];
  object: CatalogRow | null;
  origin: string;
  destination: PackDestination;
  locale: "ru" | "en";
};

export type PublicationPack =
  | { ready: false; reason: "approval" }
  | {
      ready: true;
      destination: PackDestination;
      locale: "ru" | "en";
      title: string;
      body: string;
      withheld: "object" | null;
      labels: string[];
      link: string | null;
      linkNote: string | null;
      photo: string | null;
      photoNote: string | null;
      clipboard: string;
    };

const educational = {
  ru: {
    title: "Как проверить сделку до оплаты",
    body: "Перед оплатой сверьте застройщика, договор и дату прайса. Этот текст учебный: в нём нет конкретного объекта, доходности и призыва купить.",
  },
  en: {
    title: "How to check a purchase before you pay",
    body: "Before paying, check the developer, the contract and the price-list date. This note is educational: it names no property, states no return and does not ask you to buy.",
  },
} as const;

const copy = {
  ai: { ru: "Материал подготовлен с помощью ИИ.", en: "Created with AI." },
  partner: { ru: "Партнёрский материал.", en: "Partner material." },
  advice: { ru: "Это не инвестиционная рекомендация.", en: "This is not investment advice." },
  noCard: {
    ru: "Объект не на витрине: нужна дата прайса и статус проверки.",
    en: "The property is not on the site: it needs a price-list date and a check status.",
  },
  noObject: {
    ru: "У поста нет объекта, ссылка на карточку не строится.",
    en: "This post has no property, so there is no card link.",
  },
  noCountry: {
    ru: "Для этой страны нет учебной страницы.",
    en: "There is no educational page for this country.",
  },
  noPublicPhoto: {
    ru: "Публичного фото нет. Закрытые файлы в пакет не кладём.",
    en: "There is no public photo. Private files stay out of the pack.",
  },
  noConsent: {
    ru: "Нет письменного согласия на фото. В пакет его не кладём.",
    en: "There is no written consent for the photo. It stays out of the pack.",
  },
  noSocialPhoto: {
    ru: "Фото объекта в учебный пакет не входит.",
    en: "The property photo stays out of the educational pack.",
  },
  safeBody: {
    ru: "Условия и цену нужно сверить с прайсом застройщика.",
    en: "Check the terms and the price against the developer's price list.",
  },
} as const;

function clean(text: string, patterns: RegExp[]) {
  const stripped = patterns.reduce((value, pattern) => dropSentences(value, pattern), text).trim();
  if (!stripped || patterns.some((pattern) => pattern.test(stripped))) return "";
  return stripped;
}

function publicPhoto(paths: string[], origin: string) {
  const path = paths.find((item) => isAssetPath(item));
  if (!path) return null;
  return new URL(path, origin).href;
}

function landingLink(
  object: CatalogRow | null,
  origin: string,
  number: number,
  locale: "ru" | "en",
) {
  if (!object) return { link: null, note: copy.noObject[locale] };
  const card = toPublicCard(object);
  if (!card) return { link: null, note: copy.noCard[locale] };
  const url = new URL(`/${directionOf(card.country)}/${card.slug}`, origin);
  url.searchParams.set("utm_source", "landing");
  url.searchParams.set("utm_medium", "manual");
  url.searchParams.set("utm_campaign", `p${number}`);
  url.searchParams.set("utm_content", locale);
  return { link: url.href, note: null };
}

function socialLink(
  country: string | null | undefined,
  origin: string,
  number: number,
  locale: "ru" | "en",
) {
  if (!country) return { link: null, note: null };
  if (country !== "GE" && country !== "TZ") return { link: null, note: copy.noCountry[locale] };
  const url = new URL(`/${directionOf(country as PublicCountry)}`, origin);
  url.searchParams.set("utm_source", "social");
  url.searchParams.set("utm_medium", "manual");
  url.searchParams.set("utm_campaign", `p${number}`);
  url.searchParams.set("utm_content", locale);
  return { link: url.href, note: null };
}

export function buildPublicationPack(input: PackInput): PublicationPack {
  const source = input.translations.find((item) => item.locale === input.locale);
  if (
    (input.status !== "scheduled" && input.status !== "published") ||
    source?.review_status !== "approved"
  ) {
    return { ready: false, reason: "approval" };
  }

  const locale = input.locale;
  const social = input.destination === "social";
  const objectName = input.object?.title.trim() ?? "";
  const mentionsObject =
    Boolean(objectName) &&
    `${source.title}\n${source.body}\n${input.disclaimer}`.includes(objectName);
  const withheld =
    social && (Boolean(input.objectId) || salesTypes.has(input.type) || mentionsObject)
      ? "object"
      : null;
  const patterns = social ? [claim, buy] : [claim];

  let title = clean(source.title, patterns);
  let body = clean(source.body, patterns);
  let disclaimer = clean(input.disclaimer, patterns);
  if (withheld) {
    title = educational[locale].title;
    body = educational[locale].body;
    if (objectName && disclaimer.includes(objectName)) disclaimer = "";
  } else if (!title) {
    title = input.object && !social ? input.object.title : educational[locale].title;
  }
  if (!body) body = social || withheld ? educational[locale].body : copy.safeBody[locale];

  const labels: string[] = [copy.ai[locale]];
  if (!social && input.objectId) labels.push(copy.partner[locale]);
  if (!disclaimer) labels.push(copy.advice[locale]);

  const linked =
    input.destination === "telegram"
      ? { link: deepLink(input.number, locale), note: null }
      : input.destination === "landing"
        ? landingLink(input.object, input.origin, input.number, locale)
        : socialLink(input.object?.country_code ?? null, input.origin, input.number, locale);

  const consent = input.object ? readStorefront(input.object.source_notes).photoConsent : false;
  const photo = social || !consent ? null : publicPhoto(input.photoPaths, input.origin);
  const photoNote = social
    ? withheld
      ? copy.noSocialPhoto[locale]
      : null
    : photo
      ? null
      : consent
        ? copy.noPublicPhoto[locale]
        : copy.noConsent[locale];
  const blocks = [
    title,
    body,
    labels.join("\n"),
    disclaimer,
    linked.link ?? linked.note,
    photo ?? photoNote,
  ];

  return {
    ready: true,
    destination: input.destination,
    locale,
    title,
    body,
    withheld,
    labels,
    link: linked.link,
    linkNote: linked.note,
    photo,
    photoNote,
    clipboard: blocks
      .filter((block): block is string => Boolean(block && block.trim()))
      .join("\n\n"),
  };
}
