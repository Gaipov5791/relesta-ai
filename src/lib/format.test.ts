import { describe, expect, it } from "vitest";
import { conversionPct, deepLink, parseStartPayload } from "./format";

describe("attribution deep link", () => {
  it("builds t.me/relesta_bot?start=p{postId}_{locale}", () => {
    expect(deepLink(214, "ru")).toBe("https://t.me/relesta_bot?start=p214_ru");
  });
  it("parses the start payload back to post and locale", () => {
    expect(parseStartPayload("p218_en")).toEqual({ postNumber: 218, locale: "en" });
    expect(parseStartPayload("hello")).toBeNull();
  });
  it("conversion is contacts over bot starts", () => {
    expect(conversionPct(3, 8)).toBe(37.5);
    expect(conversionPct(0, 0)).toBe(0);
  });
});
