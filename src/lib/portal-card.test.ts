import { describe, expect, it } from "vitest";
import { portalFeedEnabled } from "./compliance";
import { buildPortalCard, portalSeller } from "./portal-card";
import { writeStorefront, type CatalogRow } from "./storefront";

const photo = "/__l5e/assets-v1/abc123/apartment.jpeg";
const origin = "https://relesta.test";

function row(patch: Partial<CatalogRow> = {}): CatalogRow {
  return {
    id: "12345678-aaaa-bbbb-cccc-ddddeeee0001",
    title: "Aura Park",
    city: "Paje",
    location: "Zanzibar",
    developer: "Aura",
    currency: "USD",
    price: 85000,
    completion: "2027",
    installment: "30/70. Доходность 8% годовых.",
    photo_urls: [photo, "objects/private.jpg"],
    video_urls: [],
    source_notes: writeStorefront("", {
      priceAsOf: "2026-11-19",
      registry: "verified",
      listed: true,
      photoConsent: true,
    }),
    country_code: "TZ",
    status: "active",
    ...patch,
  };
}

describe("portal card", () => {
  it("stays a manual card and never turns the feed on", () => {
    expect(portalFeedEnabled).toBe(false);
    const card = buildPortalCard(row(), origin);
    expect(card.ready).toBe(true);
    expect(card.feed).toBe(false);
    if (!card.ready) return;
    expect(card.clipboard).toContain("Realting");
    expect(card.clipboard).toContain("Prian");
    expect(card.clipboard).toContain("Homesoverseas");
    expect(card.clipboard).toContain("По данным застройщика");
    expect(card.clipboard).toContain("30/70.");
    expect(card.clipboard).not.toContain("Доходность");
    expect(card.clipboard).not.toContain("objects/private.jpg");
    expect(card.clipboard).toContain(`${origin}${photo}`);
    expect(card.link).toContain("/zanzibar/aura-park-12345678");
    expect(card.link).toContain("utm_source=portal");
    expect(card.link).toContain("utm_medium=manual");
    expect(card.clipboard).toContain(portalSeller);
    expect(card.clipboard).toContain("Это не инвестиционная рекомендация.");
  });

  it("lists every missing gate and does not prepare a partial card", () => {
    const card = buildPortalCard(
      row({
        country_code: "TH",
        photo_urls: ["objects/private.jpg"],
        source_notes: writeStorefront("", {
          priceAsOf: null,
          registry: "unchecked",
          listed: false,
          photoConsent: false,
        }),
      }),
      origin,
    );
    expect(card.ready).toBe(false);
    if (card.ready) return;
    expect(card.gaps).toEqual(["country", "catalog", "consent", "photo"]);
    expect(card.feed).toBe(false);
    expect("clipboard" in card).toBe(false);
  });

  it("refuses a title that states a return", () => {
    const card = buildPortalCard(row({ title: "Доходность у моря" }), origin);
    expect(card.ready).toBe(false);
    if (card.ready) return;
    expect(card.gaps).toContain("claim");
  });
});
