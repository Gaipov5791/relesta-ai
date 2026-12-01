import { describe, expect, it } from "vitest";
import { outgoingText, replyWindow, textReplyInput } from "./whatsapp-chat";

describe("WhatsApp text replies", () => {
  const inbound = "2026-12-01T05:38:28Z";
  it("allows free text strictly within the 24-hour inbound window", () => {
    expect(replyWindow(inbound, Date.parse("2026-12-02T05:38:27Z")).open).toBe(true);
    expect(replyWindow(inbound, Date.parse("2026-12-02T05:38:28Z")).open).toBe(false);
    expect(replyWindow(null).open).toBe(false);
    expect(replyWindow("invalid").open).toBe(false);
  });
  it("rejects blank text and text beyond WhatsApp's 4096 character limit", () => {
    expect(textReplyInput.safeParse({ type: "text", to: "375333032571", text: "  " }).success).toBe(
      false,
    );
    expect(
      textReplyInput.safeParse({ type: "text", to: "375333032571", text: "a".repeat(4096) })
        .success,
    ).toBe(true);
    expect(
      textReplyInput.safeParse({ type: "text", to: "375333032571", text: "a".repeat(4097) })
        .success,
    ).toBe(false);
  });
  it("retains plain text separately from the provider acceptance response", () => {
    expect(
      outgoingText({
        request: { type: "text", text: { body: "Test from Relesta: WhatsApp integration works!" } },
        response: { messages: [{ id: "wamid.test" }] },
      }),
    ).toBe("Test from Relesta: WhatsApp integration works!");
    expect(outgoingText({ id: "wamid.test", status: "sent" })).toBeNull();
  });
});
