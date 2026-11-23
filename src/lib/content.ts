import { z } from "zod";

export const contentFormats = ["investment", "lifestyle", "urgent", "educational"] as const;
export type ContentFormat = (typeof contentFormats)[number];
export const postTypes = [...contentFormats, "tips", "market", "listing"] as const;
export const bilingualSchema = z.object({
  ru: z.object({ title: z.string(), body: z.string() }),
  en: z.object({ title: z.string(), body: z.string() }),
});
export type BilingualContent = z.infer<typeof bilingualSchema>;
export const generationSchema = z.object({
  type: z.enum(postTypes),
  objectId: z.string().uuid().nullable(),
  channelId: z.string().uuid().nullable().optional(),
  brief: z.string().max(3000).optional(),
  count: z.number().int().min(1).max(3),
});
export function localDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function localDateTime(date: Date) {
  return `${localDateKey(date)}T${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}
export function scheduleError(
  slot: string,
  channelId: string,
  posts: { id: string; channel_id: string | null; status: string; scheduled_at: string | null }[],
  postId: string,
  now = Date.now(),
) {
  if (!channelId) return "channel";
  const time = new Date(slot).getTime();
  if (!Number.isFinite(time) || time <= now) return "future";
  if (
    posts.some(
      (p) =>
        p.id !== postId &&
        p.channel_id === channelId &&
        p.status === "scheduled" &&
        p.scheduled_at &&
        new Date(p.scheduled_at).getTime() === time,
    )
  )
    return "occupied";
  return null;
}
export function publishable(status: string, reviewStatus: string) {
  return status === "scheduled" && reviewStatus === "approved";
}
