import { describe, expect, it } from "vitest";
import { isAssetPath, storagePaths, videoFormat, sourceNotes } from "./media";

describe("imported property resources", () => {
  it("resolves CDN resources without sending them to private storage", () => {
    expect(storagePaths(["seed:batumi", "/__l5e/assets-v1/abc/photo.jpg", "object/photo.jpg", "object/photo.jpg"])).toEqual(["object/photo.jpg"]);
  });
  it("does not allow arbitrary external URLs to become server download targets", () => {
    expect(isAssetPath("https://example.com/private")).toBe(false);
    expect(isAssetPath("/__l5e/assets-v1/abc/photo.jpg")).toBe(true);
  });
  it("classifies the supplied video dimensions", () => {
    expect(videoFormat(478, 850)).toBe("portrait");
    expect(videoFormat(1024, 576)).toBe("landscape");
  });
  it("reads bilingual source notes without losing existing plain notes", () => {
    expect(sourceNotes('{"ru":"09.11.2026","en":"2026-11-09"}', "en")).toBe("2026-11-09");
    expect(sourceNotes("original", "ru")).toBe("original");
  });
});