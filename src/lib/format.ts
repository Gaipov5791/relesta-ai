export function formatPrice(price: number, currency: string, locale: "ru" | "en" = "ru") {
  if (currency === "THB") {
    if (price >= 1_000_000) {
      const m = (price / 1_000_000).toFixed(1).replace(/\.0$/, "");
      return `฿${m} ${locale === "ru" ? "млн" : "M"}`;
    }
    return `฿${price.toLocaleString("ru-RU")}`;
  }
  const sym = currency === "USD" ? "$" : currency === "EUR" ? "€" : currency === "GEL" ? "₾" : `${currency} `;
  return `${sym}${Math.round(price).toLocaleString("ru-RU").replace(/,/g, " ")}`;
}

export const flag = (cc: string) => (cc === "GE" ? "🇬🇪" : cc === "TH" ? "🇹🇭" : cc === "TZ" ? "🇹🇿" : "🏳️");

export function formatElapsed(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

export const BOT_USERNAME = "relesta_bot";

/** Attribution deep link: t.me/relesta_bot?start=p{postNumber}_{locale} */
export function deepLink(postNumber: number, locale: string) {
  return `https://t.me/${BOT_USERNAME}?start=p${postNumber}_${locale}`;
}

/** Parse the /start payload produced by deepLink(). */
export function parseStartPayload(payload: string): { postNumber: number; locale: "ru" | "en" } | null {
  const m = /^p(\d+)_(ru|en)$/.exec(payload.trim());
  if (!m || !m[1] || !m[2]) return null;
  return { postNumber: Number(m[1]), locale: m[2] as "ru" | "en" };
}

/** Lead conversion: contacts left (phone) ÷ bot starts from posts, in %. */
export function conversionPct(leadsWithContact: number, botStarts: number) {
  if (botStarts === 0) return 0;
  return Math.round((leadsWithContact / botStarts) * 1000) / 10;
}
