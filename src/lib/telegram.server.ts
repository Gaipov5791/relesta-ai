import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { deepLink } from "./format";
import { sendPublication } from "./telegram-media";
import { getRequestUrl } from "@tanstack/react-start/server";
import batumiImg from "@/assets/obj-batumi.jpg";
import phuketImg from "@/assets/obj-phuket.jpg";
import { isAssetPath } from "./media";
import { publishable } from "./content";

const GATEWAY = "https://connector-gateway.lovable.dev/telegram";

export function telegramConfigured() {
  return Boolean(process.env["LOVABLE_API_KEY"] && process.env["TELEGRAM_API_KEY"]);
}

export async function tg<T = unknown>(method: string, payload: unknown): Promise<T> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const tgKey = process.env["TELEGRAM_API_KEY"];
  if (!lovableKey || !tgKey) throw new Error("TELEGRAM_NOT_CONNECTED");
  const multipart = payload instanceof FormData;
  const res = await fetch(`${GATEWAY}/${method}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": tgKey,
      ...(!multipart ? { "Content-Type": "application/json" } : {}),
    },
    body: multipart ? payload : JSON.stringify(payload),
  });
  const json = (await res.json().catch(() => ({}))) as { ok?: boolean; result?: T; description?: string };
  if (!res.ok || !json.ok) throw new Error(`Telegram ${method} failed: ${json.description ?? res.status}`);
  return json.result as T;
}

const CTA_LABEL = { ru: "Узнать цену", en: "Get the price" } as const;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function publishPost(db: SupabaseClient<Database>, postId: string) {
  const { data: post, error } = await db
    .from("posts")
    .select("*, channels(*), post_translations(*), objects(photo_urls)")
    .eq("id", postId)
    .single();
  if (error || !post) throw new Error("Post not found");
  const channel = post.channels;
  if (!channel?.external_id) throw new Error("Channel has no Telegram id");
  const locale = (channel.locale === "en" ? "en" : "ru") as "ru" | "en";
  const tr =
    post.post_translations.find((t) => t.locale === locale);
  if (!tr) throw new Error("Post has no text");
  if (!publishable(post.status, tr.review_status)) throw new Error("Публикация требует согласования / Human approval is required");
  const text = `<b>${esc(tr.title)}</b>\n\n${esc(tr.body)}\n\n<i>${esc(post.disclaimer)}</i>`;
  const photos: Blob[] = [];
  for (const path of post.objects?.photo_urls ?? []) {
    const seed = path === "seed:batumi" ? batumiImg : path === "seed:phuket" ? phuketImg : null;
    if (seed || isAssetPath(path)) {
      const response = await fetch(new URL(seed ?? path, getRequestUrl()));
      if (!response.ok) throw new Error("Property photo download failed");
      photos.push(await response.blob());
    } else {
      const { data, error: downloadError } = await db.storage.from("object-files").download(path);
      if (downloadError || !data) throw new Error("Property photo download failed");
      photos.push(data);
    }
  }
  const msg = await sendPublication((method, payload) => tg<{ message_id: number }>(method, payload), channel.external_id, text, {
    inline_keyboard: [[{ text: CTA_LABEL[tr.locale === "en" ? "en" : "ru"], url: deepLink(post.number, tr.locale) }]],
  }, photos);
  const { error: updateError } = await db
    .from("posts")
    .update({ status: "published", published_at: new Date().toISOString(), external_message_id: String(msg.message_id) })
    .eq("id", postId);
  if (updateError) throw updateError;
  return { messageId: msg.message_id };
}
