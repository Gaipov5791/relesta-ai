import { describe, expect, it } from "vitest";
import { writeStorefront } from "./storefront";
import { buildPublicationPack, destinationForPlatform, type PackInput } from "./publication-pack";

const origin = "https://relesta.test";
const photo = "/__l5e/assets-v1/abc123/apartment.jpeg";

function object(listed: boolean, photoConsent = false) {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    title: "Ambassadori Island",
    city: "Batumi",
    location: "Batumi",
    developer: "Ambassadori",
    currency: "USD",
    price: 120000,
    completion: "2027",
    installment: "30/70",
    photo_urls: [photo, "objects/private.jpg"],
    video_urls: [],
    source_notes: writeStorefront("", {
      priceAsOf: listed ? "2026-11-01" : null,
      registry: listed ? "verified" : "unchecked",
      listed,
      photoConsent,
    }),
    country_code: "GE",
    status: "active",
  };
}

function input(patch: Partial<PackInput> = {}): PackInput {
  return {
    status: "scheduled",
    type: "listing",
    number: 214,
    objectId: object(true).id,
    translations: [
      {
        locale: "ru",
        title: "Ambassadori Island",
        body: "Квартира у моря в Батуми. Доходность 12% годовых. Сдача в 2027 году.",
        review_status: "approved",
      },
      {
        locale: "en",
        title: "Ambassadori Island",
        body: "A seaside apartment in Batumi. Expected yield is 12%. Handover in 2027.",
        review_status: "approved",
      },
    ],
    disclaimer: "Это не инвестиционная рекомендация.",
    photoPaths: [photo, "objects/private.jpg"],
    object: object(true),
    origin,
    destination: "telegram",
    locale: "ru",
    ...patch,
  };
}

describe("publication pack", () => {
  it("maps a channel platform to one manual destination", () => {
    expect(destinationForPlatform("telegram")).toBe("telegram");
    expect(destinationForPlatform("")).toBe("telegram");
    expect(destinationForPlatform("Landing")).toBe("landing");
    expect(destinationForPlatform("TikTok")).toBe("social");
    expect(destinationForPlatform("pinterest")).toBe("social");
  });

  it("waits for human approval", () => {
    expect(buildPublicationPack(input({ status: "review" })).ready).toBe(false);
    expect(
      buildPublicationPack(
        input({
          translations: input().translations.map((item) =>
            item.locale === "ru" ? { ...item, review_status: "pending" } : item,
          ),
        }),
      ).ready,
    ).toBe(false);
  });

  it("keeps the property for Telegram and drops the income claim", () => {
    const pack = buildPublicationPack(input());
    expect(pack.ready).toBe(true);
    if (!pack.ready) return;
    expect(pack.clipboard).toContain("Квартира у моря в Батуми.");
    expect(pack.clipboard).toContain("Сдача в 2027 году.");
    expect(pack.clipboard).not.toContain("Доходность");
    expect(pack.clipboard).toContain("https://t.me/relesta_bot?start=p214_ru");
    expect(pack.clipboard).not.toContain("utm_");
    expect(pack.photo).toBeNull();
    expect(pack.clipboard).toContain("письменного согласия");
    expect(pack.clipboard).not.toContain(photo);
    expect(pack.clipboard).not.toContain("objects/private.jpg");
    expect(pack.labels).toEqual(["Материал подготовлен с помощью ИИ.", "Партнёрский материал."]);
    expect(pack.clipboard).toContain("Это не инвестиционная рекомендация.");
    expect(pack.withheld).toBeNull();
  });

  it("adds a public photo only after written consent", () => {
    const pack = buildPublicationPack(input({ object: object(true, true) }));
    expect(pack.ready).toBe(true);
    if (!pack.ready) return;
    expect(pack.photo).toBe(`${origin}${photo}`);
    expect(pack.clipboard).toContain(`${origin}${photo}`);
    expect(pack.clipboard).not.toContain("objects/private.jpg");
  });

  it("builds a landing link only for a listed property", () => {
    const listed = buildPublicationPack(input({ destination: "landing" }));
    expect(listed.ready).toBe(true);
    if (!listed.ready) return;
    expect(listed.link).toContain("/georgia/ambassadori-island-");
    expect(listed.link).toContain("utm_source=landing");
    expect(listed.link).toContain("utm_medium=manual");
    expect(listed.link).toContain("utm_campaign=p214");
    const hidden = buildPublicationPack(input({ destination: "landing", object: object(false) }));
    expect(hidden.ready).toBe(true);
    if (!hidden.ready) return;
    expect(hidden.link).toBeNull();
    expect(hidden.linkNote).toContain("дата прайса");
  });

  it("keeps an object post educational on social networks", () => {
    const pack = buildPublicationPack(input({ destination: "social" }));
    expect(pack.ready).toBe(true);
    if (!pack.ready) return;
    expect(pack.withheld).toBe("object");
    expect(pack.clipboard).not.toContain("Ambassadori");
    expect(pack.clipboard).not.toContain("Доходность");
    expect(pack.clipboard).not.toContain("Батуми");
    expect(pack.clipboard).not.toContain("t.me/");
    expect(pack.clipboard).not.toContain(photo);
    expect(pack.photo).toBeNull();
    expect(pack.link).toContain("/georgia?");
    expect(pack.link).toContain("utm_source=social");
    expect(pack.labels).not.toContain("Партнёрский материал.");
    expect(pack.clipboard).toContain("нет конкретного объекта");
  });

  it("strips a buy call from an educational social post", () => {
    const pack = buildPublicationPack(
      input({
        destination: "social",
        type: "educational",
        objectId: null,
        object: null,
        photoPaths: [],
        translations: [
          {
            locale: "ru",
            title: "Как читать договор",
            body: "Сверьте стороны договора и дату прайса. Купите квартиру сегодня.",
            review_status: "approved",
          },
        ],
      }),
    );
    expect(pack.ready).toBe(true);
    if (!pack.ready) return;
    expect(pack.withheld).toBeNull();
    expect(pack.body).toContain("Сверьте стороны договора");
    expect(pack.clipboard).not.toContain("Купите");
    expect(pack.link).toBeNull();
  });
});
