import { describe, expect, it } from "vitest";
import { isOptOut, parseContactTable, planTestBatch, previewImport, toE164 } from "./broadcast";

describe("WhatsApp test broadcast", () => {
  it("normalizes UAE numbers to E.164 and rejects short values", () => {
    expect(toE164("+971 50 123 4567")).toBe("+971501234567");
    expect(toE164("971501234567")).toBe("+971501234567");
    expect(toE164("0501234567")).toBe("+971501234567");
    expect(toE164("555")).toBeNull();
  });

  it("keeps blocked contacts blocked and drops duplicate rows", () => {
    const preview = previewImport(
      [
        { phone: "0501111111", name: "A", source: "csv" },
        { phone: "+971501111111", name: "A again", source: "csv" },
        { phone: "0502222222", name: "Blocked", source: "csv" },
        { phone: "0503333333", name: "Known", source: "csv" },
        { phone: "12", name: "Bad", source: "csv" },
      ],
      [
        { phone_e164: "+971502222222", status: "opted_out" },
        { phone_e164: "+971503333333", status: "active" },
      ],
    );
    expect(preview.map((row) => row.action)).toEqual(["insert", "duplicate", "keep_blocked", "refresh", "invalid"]);
    expect(preview.find((row) => row.action === "keep_blocked")?.status).toBe("opted_out");
  });

  it("reads a headered CSV without sending it anywhere", () => {
    const rows = parseContactTable("phone,name\n0501234567,Ada\n");
    expect(rows).toEqual([{ phone: "0501234567", name: "Ada", source: "csv" }]);
  });

  it("refuses an unapproved template and caps a test without consent at two", () => {
    const contacts = [
      { id: "1", status: "active", consent: false },
      { id: "2", status: "active", consent: false },
      { id: "3", status: "active", consent: false },
      { id: "4", status: "opted_out", consent: true },
    ];
    expect(planTestBatch({ contacts, templateApproved: false, requested: 10 }).ok).toBe(false);
    const test = planTestBatch({ contacts, templateApproved: true, requested: 10 });
    expect(test).toEqual({ ok: true, status: "sent_test", contactIds: ["1", "2"] });
  });

  it("lets a consented list use the daily cap and still skips opt-outs", () => {
    const contacts = [
      { id: "1", status: "active", consent: true },
      { id: "2", status: "do_not_contact", consent: true },
    ];
    expect(planTestBatch({ contacts, templateApproved: true, requested: 500 })).toEqual({
      ok: true,
      status: "sent_test",
      contactIds: ["1"],
    });
  });

  it("recognizes STOP and does not treat a normal reply as opt-out", () => {
    expect(isOptOut("STOP")).toBe(true);
    expect(isOptOut("Отписаться.")).toBe(true);
    expect(isOptOut("No longer interested")).toBe(true);
    expect(isOptOut("Yes, Georgia")).toBe(false);
  });
});
