import { describe, expect, it } from "vitest";
import { passes, photoUrl } from "./data";

describe("region filter", () => {
  it("lets an empty country through only the all filter", () => {
    expect(passes("all", null)).toBe(true);
    expect(passes("all", "")).toBe(true);
    expect(passes("GE", null)).toBe(false);
    expect(passes("GE", "")).toBe(false);
    expect(passes("GE", undefined)).toBe(false);
    expect(passes("TH", "TH")).toBe(true);
    expect(passes("GE", "TH")).toBe(false);
  });
  it("does not substitute demo seed photos", () => {
    expect(photoUrl("seed:batumi", {})).toBeUndefined();
    expect(photoUrl("seed:phuket", {})).toBeUndefined();
    expect(photoUrl("object/photo.jpg", { "object/photo.jpg": "https://signed.example/photo" })).toBe(
      "https://signed.example/photo",
    );
  });
});
