import { describe, expect, it } from "vitest";
import { autopostConnected, leadsCaptureEnabled, portalFeedEnabled } from "./compliance";
import {
  canPublish,
  priceAsOfLabel,
  publicSlug,
  readStorefront,
  sitemapXml,
  telegramLink,
  toPublicCard,
  whatsappLink,
  writeStorefront,
  type CatalogRow,
} from "./storefront";

const row: CatalogRow = {
  id: "12345678-aaaa-bbbb-cccc-ddddeeee0001",
  title: "Aura Park",
  city: "Paje",
  location: "Zanzibar",
  developer: "Aura",
  currency: "USD",
  price: 85000,
  completion: "2027",
  installment: "по договору",
  photo_urls: ["https://example.com/secret.jpg", "/__l5e/assets-v1/abc/photo.jpg"],
  video_urls: ["object/private.mp4"],
  source_notes: "",
  country_code: "TZ",
  status: "active",
};

describe("storefront publication", () => {
  it("keeps lead capture, the portal feed and autoposting switched off", () => {
    expect(leadsCaptureEnabled).toBe(false);
    expect(portalFeedEnabled).toBe(false);
    expect(autopostConnected).toBe(false);
  });

  it("preserves bilingual notes when the price date is saved", () => {
    const notes = writeStorefront('{"ru":"прайс","en":"price list"}', {
      priceAsOf: "2026-11-09",
      registry: "risk",
      listed: true,
      photoConsent: false,
    });
    expect(JSON.parse(notes).ru).toBe("прайс");
    expect(readStorefront(notes)).toEqual({ priceAsOf: "2026-11-09", registry: "risk", listed: true, photoConsent: false });
  });

  it("publishes Georgia and Zanzibar only with a price date and a check status", () => {
    expect(canPublish({ priceAsOf: "2026-11-09", registry: "unchecked", listed: true, photoConsent: false }, 100, "GE")).toBe(false);
    expect(canPublish({ priceAsOf: "2026-02-31", registry: "verified", listed: true, photoConsent: false }, 100, "GE")).toBe(false);
    expect(canPublish({ priceAsOf: "2026-11-09", registry: "verified", listed: true, photoConsent: false }, 100, "TH")).toBe(false);
    expect(canPublish({ priceAsOf: "2026-11-09", registry: "risk", listed: true, photoConsent: false }, 100, "TZ")).toBe(true);
  });

  it("builds a public card without yield, private files, or an undated price", () => {
    const hidden = toPublicCard(row);
    expect(hidden).toBeNull();
    const notes = writeStorefront(row.source_notes, { priceAsOf: "2026-11-19", registry: "verified", listed: true, photoConsent: false });
    const withheld = toPublicCard({ ...row, source_notes: notes, yield_pct: 15 } as CatalogRow & { yield_pct: number });
    expect(withheld?.photo).toBeNull();
    expect(withheld?.video).toBeNull();
    const consented = writeStorefront(row.source_notes, { priceAsOf: "2026-11-19", registry: "verified", listed: true, photoConsent: true });
    const card = toPublicCard({ ...row, source_notes: consented, yield_pct: 15 } as CatalogRow & { yield_pct: number });
    expect(card?.photo).toBe("/__l5e/assets-v1/abc/photo.jpg");
    expect(card?.video).toBeNull();
    expect(card?.priceLabel).toBe(priceAsOfLabel(85000, "USD", "2026-11-19"));
    expect(card && "yield_pct" in card).toBe(false);
    expect(publicSlug("Aura Park", row.id)).toBe("aura-park-12345678");
  });

  it("opens Telegram without creating a lead payload and skips a missing WhatsApp number", () => {
    expect(telegramLink("georgia")).toBe("https://t.me/relesta_bot?start=land_ge");
    expect(whatsappLink("", "georgia")).toBeNull();
    expect(whatsappLink("+48 500 000 000", "zanzibar")).toContain("https://wa.me/48500000000?text=");
  });

  it("lists public pages in the sitemap", () => {
    expect(sitemapXml("https://example.com", ["/georgia"])).toContain("<loc>https://example.com/georgia</loc>");
  });
});
