import { describe, expect, it } from "vitest";
import { weekBounds, weeklySummary, type WeekDeal, type WeekLead } from "./weekly-summary";

const now = new Date(2026, 10, 26, 15, 0, 0);

function lead(day: number, patch: Partial<WeekLead> = {}): WeekLead {
  return {
    created_at: new Date(2026, 10, day, 12, 0, 0).toISOString(),
    phone: null,
    source_cta: null,
    telegram_user_id: 1,
    source_post_id: "post",
    country_code: "GE",
    ...patch,
  };
}

describe("weekly summary", () => {
  it("starts the week on Monday", () => {
    const { start, end } = weekBounds(now);
    expect(start.getDay()).toBe(1);
    expect(start.getDate()).toBe(23);
    expect(end.getDate()).toBe(30);
    expect(weekBounds(new Date(2026, 10, 23, 0, 30, 0)).start.getDate()).toBe(23);
    expect(weekBounds(new Date(2026, 10, 22, 23, 0, 0)).start.getDate()).toBe(16);
  });

  it("counts Telegram visits and enquiries already stored this week", () => {
    const summary = weeklySummary(
      [
        lead(22),
        lead(23, { phone: "+995555" }),
        lead(26, { source_cta: "Узнать цену" }),
        lead(26, { telegram_user_id: null, source_post_id: null, phone: "+1" }),
        lead(30),
      ],
      [],
      now,
    );
    expect(summary.visits).toBe(2);
    expect(summary.enquiries).toBe(2);
    expect(summary.deals).toBe(0);
    expect(summary.commission).toBeNull();
    expect(summary.socialReach).toBeNull();
  });

  it("leaves deals unknown when the table cannot be read", () => {
    const summary = weeklySummary([lead(26, { phone: "+995555" })], null, now);
    expect(summary.visits).toBe(1);
    expect(summary.enquiries).toBe(1);
    expect(summary.deals).toBeNull();
    expect(summary.commission).toBeNull();
  });

  it("sums only recorded commissions and respects the country", () => {
    const deals: WeekDeal[] = [
      { created_at: lead(24).created_at, fee_amount: 1000, country_code: "GE" },
      { created_at: lead(25).created_at, fee_amount: null, country_code: "GE" },
      { created_at: lead(25).created_at, fee_amount: 500, country_code: "TZ" },
    ];
    expect(weeklySummary([], deals, now, "GE")).toMatchObject({ deals: 2, commission: 1000 });
    expect(weeklySummary([], deals, now, "TH")).toMatchObject({ deals: 0, commission: null });
  });
});
