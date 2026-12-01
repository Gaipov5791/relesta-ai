import { describe, expect, it } from "vitest";
import {
  aggregateCampaignHistory,
  bodyParamCount,
  buildTemplateParams,
  filterContacts,
  mergeCampaignContacts,
  normalizeWhatsAppAccessToken,
  waDigits,
} from "./whatsapp-campaign";

describe("whatsapp campaign helpers", () => {
  it("removes whitespace, quotes and a Bearer prefix from pasted access tokens", () => {
    expect(normalizeWhatsAppAccessToken("  EAAG_test_token  ")).toBe("EAAG_test_token");
    expect(normalizeWhatsAppAccessToken("Bearer EAAG_test_token")).toBe("EAAG_test_token");
    expect(normalizeWhatsAppAccessToken('"Bearer EAAG_test_token"')).toBe("EAAG_test_token");
    expect(normalizeWhatsAppAccessToken("//EAAG_test_token")).toBe("EAAG_test_token");
    expect(normalizeWhatsAppAccessToken("// Bearer EAAG_test_token")).toBe("EAAG_test_token");
    expect(normalizeWhatsAppAccessToken(undefined)).toBe("");
  });

  it("normalizes phones to digits", () => {
    expect(waDigits("+971 50 123 4567")).toBe("971501234567");
    expect(waDigits("12")).toBeNull();
  });

  it("merges contacts, hides opted out, and prefers whatsapp rows", () => {
    const rows = mergeCampaignContacts(
      [
        { phone: "971501111111", name: "Ada", opted_out: false },
        { phone: "971502222222", name: "Blocked", opted_out: true },
      ],
      [
        { phone: "+971501111111", name: "Ada lead" },
        { phone: "+971503333333", name: "Bea" },
        { phone: null, name: "No phone" },
      ],
    );
    expect(rows).toEqual([
      { phone: "971501111111", name: "Ada", source: "whatsapp" },
      { phone: "971503333333", name: "Bea", source: "lead" },
    ]);
  });

  it("filters by name or digits and builds template params", () => {
    const contacts = [
      { phone: "971501111111", name: "Ada", source: "whatsapp" as const },
      { phone: "971502222222", name: "Bea", source: "lead" as const },
    ];
    expect(filterContacts(contacts, "be").map((c) => c.phone)).toEqual(["971502222222"]);
    expect(bodyParamCount("Hi {{1}} in {{2}}")).toBe(2);
    expect(bodyParamCount("Hello world")).toBe(0);
    expect(buildTemplateParams(0, "Ada", "Dubai")).toEqual([]);
    expect(buildTemplateParams(2, "Ada", "Dubai")).toEqual(["Ada", "Dubai"]);
  });

  it("aggregates history by day and template", () => {
    const history = aggregateCampaignHistory([
      { created_at: "2026-11-30T10:00:00Z", template_name: "hello_world", status: "sent", phone: "1" },
      { created_at: "2026-11-30T11:00:00Z", template_name: "hello_world", status: "delivered", phone: "2" },
      { created_at: "2026-11-30T12:00:00Z", template_name: "hello_world", status: "failed", phone: "3" },
      { created_at: "2026-11-29T09:00:00Z", template_name: "relesta_property_offer", status: "read", phone: "1" },
    ]);
    expect(history[0]).toMatchObject({
      date: "2026-11-30",
      template: "hello_world",
      recipients: 3,
      sent: 1,
      delivered: 1,
      failed: 1,
      read: 0,
    });
    expect(history[1]).toMatchObject({
      date: "2026-11-29",
      template: "relesta_property_offer",
      recipients: 1,
      read: 1,
    });
  });
});
