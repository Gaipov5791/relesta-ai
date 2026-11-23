import { describe, expect, it } from "vitest";
import { contentFormats, generationSchema, publishable, scheduleError } from "./content";

describe("Content studio rules", () => {
  it("supports four requested post formats", () => {
    expect(contentFormats).toEqual(["investment", "lifestyle", "urgent", "educational"]);
    for (const type of contentFormats)
      expect(generationSchema.safeParse({ type, objectId: null, count: 1 }).success).toBe(true);
    expect(generationSchema.safeParse({ type: "unknown", objectId: null, count: 1 }).success).toBe(
      false,
    );
  });
  it("only publishes a human-approved scheduled post", () => {
    expect(publishable("scheduled", "approved")).toBe(true);
    expect(publishable("review", "approved")).toBe(false);
    expect(publishable("scheduled", "pending")).toBe(false);
    expect(publishable("published", "approved")).toBe(false);
  });
  it("requires a future date for approval", () => {
    const now = new Date("2026-11-23T11:26:00Z").getTime();
    expect(scheduleError("2026-11-23T11:25:00Z", "a", [], "p", now)).toBe("future");
    expect(scheduleError("2026-11-23T12:00:00Z", "a", [], "p", now)).toBeNull();
  });
  it("does not double-book a channel at the same time", () => {
    const posts = [
      { id: "p1", channel_id: "a", status: "scheduled", scheduled_at: "2026-11-24T12:00:00Z" },
    ];
    expect(scheduleError("2026-11-24T12:00:00Z", "a", posts, "p2", 0)).toBe("occupied");
    expect(scheduleError("2026-11-24T12:00:00Z", "b", posts, "p2", 0)).toBeNull();
    expect(scheduleError("2026-11-24T12:00:00Z", "a", posts, "p1", 0)).toBeNull();
  });
});
