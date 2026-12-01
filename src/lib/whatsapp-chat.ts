import { z } from "zod";

export const textReplyInput = z.object({
  type: z.literal("text"),
  to: z.string().regex(/^\+?\d{8,15}$/),
  text: z.string().trim().min(1).max(4096),
});

export function replyWindow(lastInbound: string | null, now = Date.now()) {
  const timestamp = lastInbound ? Date.parse(lastInbound) : NaN;
  const remaining =
    Number.isFinite(timestamp) && timestamp <= now
      ? Math.max(0, timestamp + 24 * 60 * 60 * 1000 - now)
      : 0;
  return { open: remaining > 0, remaining };
}

export function outgoingText(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const request = "request" in payload ? payload.request : payload;
  if (!request || typeof request !== "object" || !("text" in request)) return null;
  const text = request.text;
  return text && typeof text === "object" && "body" in text && typeof text.body === "string"
    ? text.body
    : null;
}
