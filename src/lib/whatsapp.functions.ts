import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { bodyParamCount, normalizeWhatsAppAccessToken } from "@/lib/whatsapp-campaign";
import { replyWindow, textReplyInput } from "@/lib/whatsapp-chat";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";

const TemplateInput = z.object({
  to: z.string().regex(/^\+?\d{8,15}$/),
  template: z.string().min(1).max(512),
  language: z.string().min(2).max(10).default("ru"),
  params: z.array(z.string().max(1000)).max(20).default([]),
});
const Input = z.union([textReplyInput, TemplateInput]);

type GraphTemplate = {
  name?: string;
  language?: string;
  status?: string;
  components?: { type?: string; text?: string }[];
};

async function assertWhatsAppAdmin(userId: string, client: SupabaseClient<Database>) {
  const { data: allowed, error } = await client.rpc("is_team_admin", { _user_id: userId });
  if (error) throw new Error(error.message);
  if (!allowed)
    throw new Error(
      "Только администратор может отправлять WhatsApp-сообщения / Admin access required",
    );
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  return db;
}

export const listWhatsAppTemplates = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertWhatsAppAdmin(context.userId, context.supabase);
    const token = normalizeWhatsAppAccessToken(process.env["WHATSAPP_ACCESS_TOKEN"]);
    const wabaId = process.env["WHATSAPP_BUSINESS_ACCOUNT_ID"];
    if (!token || !wabaId) throw new Error("WhatsApp не настроен");

    const url = new URL(`https://graph.facebook.com/v21.0/${wabaId}/message_templates`);
    url.searchParams.set("status", "APPROVED");
    url.searchParams.set("limit", "100");
    url.searchParams.set("fields", "name,language,status,components");

    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    const body = (await res.json().catch(() => ({}))) as {
      data?: GraphTemplate[];
      error?: { message?: string };
    };
    if (!res.ok) throw new Error(body.error?.message ?? `HTTP ${res.status}`);

    return (body.data ?? [])
      .flatMap((row) => {
        if (!row.name || !row.language) return [];
        const bodyText =
          row.components?.find((c) => (c.type ?? "").toUpperCase() === "BODY")?.text ?? "";
        return [
          {
            name: row.name,
            language: row.language,
            status: row.status ?? "APPROVED",
            bodyText,
            paramCount: bodyParamCount(bodyText),
          },
        ];
      })
      .sort((a, b) => a.name.localeCompare(b.name) || a.language.localeCompare(b.language));
  });

export const whatsappSend = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => Input.parse(d))
  .handler(async ({ data, context }) => {
    const db = await assertWhatsAppAdmin(context.userId, context.supabase);
    const token = normalizeWhatsAppAccessToken(process.env["WHATSAPP_ACCESS_TOKEN"]);
    const phoneId = process.env["WHATSAPP_PHONE_NUMBER_ID"];
    if (!token || !phoneId) throw new Error("WhatsApp не настроен");

    const phone = data.to.replace(/^\+/, "");
    const { data: contact, error: contactError } = await db
      .from("whatsapp_contacts")
      .select("opted_out,last_inbound_at")
      .eq("phone", phone)
      .maybeSingle();
    if (contactError) throw new Error(contactError.message);
    if (contact?.opted_out)
      return { ok: false as const, skipped: true, error: "Контакт отписался / Contact opted out" };
    const isText = "type" in data && data.type === "text";
    if (isText && !replyWindow(contact?.last_inbound_at ?? null).open) {
      return {
        ok: false as const,
        skipped: true,
        error:
          "24-часовое окно закрыто. Нужен одобренный шаблон / 24-hour window closed; use an approved template",
      };
    }
    const request =
      "text" in data
        ? {
            messaging_product: "whatsapp",
            to: phone,
            type: "text",
            text: { body: data.text },
          }
        : {
            messaging_product: "whatsapp",
            to: phone,
            type: "template",
            template: {
              name: data.template,
              language: { code: data.language },
              ...(data.params.length
                ? {
                    components: [
                      {
                        type: "body",
                        parameters: data.params.map((text) => ({ type: "text", text })),
                      },
                    ],
                  }
                : {}),
            },
          };
    const templateName = "template" in data ? data.template : null;

    const res = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(request),
    });
    const body = (await res.json().catch(() => ({}))) as {
      messages?: { id: string }[];
      error?: { code?: number; message?: string };
    };
    const wamid = body.messages?.[0]?.id ?? null;
    if (!res.ok || !wamid) {
      const { error: saveError } = await db.from("whatsapp_messages").insert({
        phone,
        template_name: templateName,
        status: "failed",
        created_by: context.userId,
        error_code: String(body.error?.code ?? res.status),
        error_message: body.error?.message ?? "Send failed",
        payload: { request, response: body } as Json,
      });
      if (saveError) throw new Error(saveError.message);
      return {
        ok: false as const,
        skipped: false,
        errorCode: String(body.error?.code ?? res.status),
        error: body.error?.message ?? `HTTP ${res.status}`,
      };
    }
    // A status callback may already have created the row — merge into it.
    const { error } = await db
      .from("whatsapp_messages")
      .upsert(
        {
          wamid,
          phone,
          template_name: templateName,
          created_by: context.userId,
          payload: { request, response: body } as Json,
        },
        { onConflict: "wamid" },
      );
    if (error)
      throw new Error(
        `Meta приняла сообщение ${wamid}, но запись истории не сохранена. Не отправляйте повторно / Meta accepted the message; history could not be saved. Do not resend.`,
      );
    return { ok: true as const, wamid };
  });
