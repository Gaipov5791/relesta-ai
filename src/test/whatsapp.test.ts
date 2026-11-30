import { describe, expect, it } from "vitest";
import { isStopWord, shouldAdvance, verifyMetaSignature } from "@/lib/whatsapp.server";
import { createHmac } from "node:crypto";

describe("whatsapp", () => {
  it("detects stop words in RU/EN", () => {
    expect(isStopWord(" СТОП ")).toBe(true);
    expect(isStopWord("stop")).toBe(true);
    expect(isStopWord("цена")).toBe(false);
  });
  it("old sent does not overwrite read", () => {
    expect(shouldAdvance("read", "sent")).toBe(false);
    expect(shouldAdvance("sent", "delivered")).toBe(true);
  });
  it("verifies signature", async () => {
    const sig = "sha256=" + createHmac("sha256", "s").update("{}").digest("hex");
    expect(await verifyMetaSignature("{}", sig, "s")).toBe(true);
    expect(await verifyMetaSignature("{}", sig, "x")).toBe(false);
  });
});
