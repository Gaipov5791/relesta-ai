import { createFileRoute } from "@tanstack/react-router";
import { holdReply, leadsCaptureEnabled } from "@/lib/compliance";
import { parseStartPayload } from "@/lib/format";

async function expectedSecret(key: string) {
  const { createHash } = await import("node:crypto");
  return createHash("sha256").update(`telegram-webhook:${key}`).digest("base64url");
}

const CTAS = {
  ru: ["Узнать цену", "Планировки", "Записаться на звонок"],
  en: ["Get the price", "Floor plans", "Book a call"],
} as const;

type TgUser = { id: number; first_name?: string; last_name?: string };
type Update = {
  update_id: number;
  message?: { chat: { id: number }; from?: TgUser; text?: string; contact?: { phone_number: string; user_id?: number } };
  callback_query?: { id: string; from: TgUser; data?: string; message?: { chat: { id: number } } };
};

export const Route = createFileRoute("/api/public/telegram/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const key = process.env["TELEGRAM_API_KEY"];
        if (!key) return new Response("Not configured", { status: 503 });
        const { timingSafeEqual } = await import("node:crypto");
        const got = Buffer.from(request.headers.get("X-Telegram-Bot-Api-Secret-Token") ?? "");
        const want = Buffer.from(await expectedSecret(key));
        if (got.length !== want.length || !timingSafeEqual(got, want)) return new Response("Unauthorized", { status: 401 });

        const update = (await request.json()) as Update;
        const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
        const { tg } = await import("@/lib/telegram.server");

        const msg = update.message;
        // 1) /start p231_ru — create a lead attributed to the post, only while capture is on.
        if (msg?.text?.startsWith("/start") && msg.from) {
          const parsed = parseStartPayload(msg.text.replace("/start", ""));
          const name = [msg.from.first_name, msg.from.last_name].filter(Boolean).join(" ") || "Telegram user";
          const locale = parsed?.locale ?? "ru";
          if (!leadsCaptureEnabled) {
            await tg("sendMessage", { chat_id: msg.chat.id, text: holdReply(locale) });
            return Response.json({ ok: true });
          }
          let leadId: string | null = null;
          if (parsed) {
            const { data: post } = await db.from("posts").select("id, object_id, channel_id").eq("number", parsed.postNumber).maybeSingle();
            const { data: lead } = await db
              .from("leads")
              .insert({
                name,
                telegram_user_id: msg.from.id,
                object_id: post?.object_id ?? null,
                source_post_id: post?.id ?? null,
                source_channel_id: post?.channel_id ?? null,
                source_locale: locale,
              })
              .select("id")
              .single();
            leadId = lead?.id ?? null;
          }
          await tg("sendMessage", {
            chat_id: msg.chat.id,
            text: locale === "en" ? "Hi! What would you like to know?" : "Здравствуйте! Что вас интересует?",
            reply_markup: {
              inline_keyboard: CTAS[locale].map((c, i) => [{ text: c, callback_data: `cta:${leadId ?? "x"}:${i}:${locale}` }]),
            },
          });
          return Response.json({ ok: true });
        }

        // 2) CTA pressed — record which button and ask for the contact
        const cb = update.callback_query;
        if (cb?.data?.startsWith("cta:")) {
          const [, leadId, idx, loc] = cb.data.split(":");
          const locale = loc === "en" ? "en" : "ru";
          if (!leadsCaptureEnabled) {
            await tg("answerCallbackQuery", { callback_query_id: cb.id });
            await tg("sendMessage", { chat_id: cb.message?.chat.id ?? cb.from.id, text: holdReply(locale) });
            return Response.json({ ok: true });
          }
          const label = CTAS[locale][Number(idx)] ?? null;
          if (leadId && leadId !== "x") await db.from("leads").update({ source_cta: label }).eq("id", leadId);
          await tg("answerCallbackQuery", { callback_query_id: cb.id });
          await tg("sendMessage", {
            chat_id: cb.message?.chat.id ?? cb.from.id,
            text:
              locale === "en"
                ? "Share your phone number and our agent will reach out. By sharing it you agree to the processing of your data."
                : "Поделитесь номером — агент свяжется с вами. Отправляя контакт, вы соглашаетесь на обработку персональных данных.",
            reply_markup: {
              keyboard: [[{ text: locale === "en" ? "📱 Share phone" : "📱 Отправить номер", request_contact: true }]],
              one_time_keyboard: true,
              resize_keyboard: true,
            },
          });
          return Response.json({ ok: true });
        }

        // 3) Contact shared — attach phone + consent to the latest lead of this user
        if (msg?.contact && msg.from) {
          if (!leadsCaptureEnabled) {
            await tg("sendMessage", {
              chat_id: msg.chat.id,
              text: holdReply("ru"),
              reply_markup: { remove_keyboard: true },
            });
            return Response.json({ ok: true });
          }
          const { data: lead } = await db
            .from("leads")
            .select("id, source_locale")
            .eq("telegram_user_id", msg.from.id)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          if (lead) {
            await db.from("leads").update({ phone: msg.contact.phone_number, consent_at: new Date().toISOString() }).eq("id", lead.id);
          }
          await tg("sendMessage", {
            chat_id: msg.chat.id,
            text: lead?.source_locale === "en" ? "Thank you! We'll be in touch shortly." : "Спасибо! Скоро свяжемся.",
            reply_markup: { remove_keyboard: true },
          });
        }
        return Response.json({ ok: true });
      },
    },
  },
});
