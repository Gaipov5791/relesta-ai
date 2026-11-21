import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { deepLink } from "./format";

const GATEWAY = "https://connector-gateway.lovable.dev/telegram";

export function telegramConfigured() {
  return Boolean(process.env["LOVABLE_API_KEY"] && process.env["TELEGRAM_API_KEY"]);
}

export async function tg<T = unknown>(method: string, payload: unknown): Promise<T> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const tgKey = process.env["TELEGRAM_API_KEY"];
  if (!lovableKey || !tgKey) throw new Error("TELEGRAM_NOT_CONNECTED");
  const res = await fetch(`${GATEWAY}/${method}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": tgKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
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
    .select("*, channels(*), post_translations(*)")
    .eq("id", postId)
    .single();
  if (error || !post) throw new Error("Post not found");
  const channel = post.channels;
  if (!channel?.external_id) throw new Error("Channel has no Telegram id");
  const locale = (channel.locale === "en" ? "en" : "ru") as "ru" | "en";
  const tr =
    post.post_translations.find((t) => t.locale === locale) ?? post.post_translations[0];
  if (!tr) throw new Error("Post has no text");
  const text = `<b>${esc(tr.title)}</b>\n\n${esc(tr.body)}\n\n<i>${esc(post.disclaimer)}</i>`;
  const msg = await tg<{ message_id: number }>("sendMessage", {
    chat_id: channel.external_id,
    text,
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [[{ text: CTA_LABEL[tr.locale === "en" ? "en" : "ru"], url: deepLink(post.number, tr.locale) }]],
    },
  });
  await db
    .from("posts")
    .update({ status: "published", published_at: new Date().toISOString(), external_message_id: String(msg.message_id) })
    .eq("id", postId);
  return { messageId: msg.message_id };
}
