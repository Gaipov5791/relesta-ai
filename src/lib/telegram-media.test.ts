import { describe, expect, it, vi } from "vitest";
import { sendPublication } from "./telegram-media";

describe("automatic property photos", () => {
  const keyboard = { inline_keyboard: [[{ text: "Узнать цену", url: "https://t.me/relesta_bot?start=p214_ru" }]] };
  const photo = () => new Blob(["image"], { type: "image/jpeg" });
  it("publishes both linked photos, followed by complete text and attribution CTA", async () => {
    const send = vi.fn().mockResolvedValue({ message_id: 42 });
    await sendPublication(send, "@batumi_home", "Full post", keyboard, [photo(), photo()]);
    expect(send.mock.calls.map((call) => call[0])).toEqual(["sendMediaGroup", "sendMessage"]);
    const form = send.mock.calls[0]?.[1] as FormData;
    expect(JSON.parse(String(form.get("media")))).toHaveLength(2);
    expect(form.get("photo0")).toBeInstanceOf(Blob);
    expect(form.get("photo1")).toBeInstanceOf(Blob);
    expect(send.mock.calls[1]?.[1]).toMatchObject({ text: "Full post", reply_markup: keyboard });
  });
  it("uses a photo caption for one photo and preserves its CTA", async () => {
    const send = vi.fn().mockResolvedValue({ message_id: 42 });
    await sendPublication(send, "@batumi_home", "Short post", keyboard, [photo()]);
    expect(send.mock.calls[0]?.[0]).toBe("sendPhoto");
    const form = send.mock.calls[0]?.[1] as FormData;
    expect(form.get("caption")).toBe("Short post");
    expect(JSON.parse(String(form.get("reply_markup")))).toEqual(keyboard);
  });
  it("never truncates a caption exceeding 1024 characters", async () => {
    const send = vi.fn().mockResolvedValue({ message_id: 42 });
    const text = "a".repeat(1025);
    await sendPublication(send, "@batumi_home", text, keyboard, [photo()]);
    expect(send.mock.calls[1]?.[1]).toMatchObject({ text });
  });
  it("splits more than ten photos into supported batches without dropping any", async () => {
    const send = vi.fn().mockResolvedValue({ message_id: 42 });
    await sendPublication(send, "@batumi_home", "Text", keyboard, Array.from({ length: 12 }, photo));
    expect(send.mock.calls.map((call) => call[0])).toEqual(["sendMediaGroup", "sendMediaGroup", "sendMessage"]);
    expect(JSON.parse(String((send.mock.calls[0]?.[1] as FormData).get("media")))).toHaveLength(10);
    expect(JSON.parse(String((send.mock.calls[1]?.[1] as FormData).get("media")))).toHaveLength(2);
  });
  it("keeps text-only publishing when a post has no linked photos", async () => {
    const send = vi.fn().mockResolvedValue({ message_id: 42 });
    await sendPublication(send, "@batumi_home", "Text", keyboard, []);
    expect(send).toHaveBeenCalledExactlyOnceWith("sendMessage", { chat_id: "@batumi_home", text: "Text", parse_mode: "HTML", reply_markup: keyboard });
  });
});