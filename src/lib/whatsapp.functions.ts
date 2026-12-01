import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { bodyParamCount, normalizeWhatsAppAccessToken } from "@/lib/whatsapp-campaign";

const Input = z.object({
  to: z.string().regex(/^\+?\d{8,15}$/),
  template: z.string().min(1).max(512),
  language: z.string().min(2).max(10).default("ru"),
  params: z.array(z.string().max(1000)).max(20).default([]),
});

type GraphTemplate = {
  name?: string;
  language?: string;
  status?: string;
  components?: { type?: string; text?: string }[];
};

async function assertWhatsAppAdmin(userId: string) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data: me } = await db.from("team_members").select("role").eq("user_id", userId).maybeSingle();
  if (me?.role !== "admin") throw new Error("Только администратор может отправлять WhatsApp-сообщения");
  return db;
}

export const listWhatsAppTemplates = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertWhatsAppAdmin(context.userId);
    const token = normalizeWhatsAppAccessToken(process.env["WHATSAPP_ACCESS_TOKEN"]);
    const wabaId = process.env["WHATSAPP_BUSINESS_ACCOUNT_ID"];
    if (!token || !wabaId) throw new Error("WhatsApp не настроен");

    const url = new URL(`https://graph.facebook.com/v21.0/${wabaId}/message_templates`);
    url.searchParams.set("status", "APPROVED");
    url.searchParams.set("limit", "100");
    url.searchParams.set("fields", "name,language,status,components");

    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    const body = (await res.json().catch(() => ({}))) as { data?: GraphTemplate[]; error?: { message?: string } };
    if (!res.ok) throw new Error(body.error?.message ?? `HTTP ${res.status}`);

    return (body.data ?? [])
      .filter((row) => row.name && row.language)
      .map((row) => {
        const bodyText = row.components?.find((c) => (c.type ?? "").toUpperCase() === "BODY")?.text ?? "";
        return {
          name: row.name!,
          language: row.language!,
          status: row.status ?? "APPROVED",
          bodyText,
          paramCount: bodyParamCount(bodyText),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name) || a.language.localeCompare(b.language));
  });

export const whatsappSend = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => Input.parse(d))
  .handler(async ({ data, context }) => {
    const db = await assertWhatsAppAdmin(context.userId);
    const token = normalizeWhatsAppAccessToken(process.env["WHATSAPP_ACCESS_TOKEN"]);
    const phoneId = process.env["WHATSAPP_PHONE_NUMBER_ID"];
    if (!token || !phoneId) throw new Error("WhatsApp не настроен");

    const phone = data.to.replace(/^\+/, "");
    const { data: contact } = await db.from("whatsapp_contacts").select("opted_out").eq("phone", phone).maybeSingle();
    if (contact?.opted_out) return { ok: false as const, skipped: true, error: "Контакт отписался" };

    const res = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp", to: phone, type: "template",
        template: {
          name: data.template, language: { code: data.language },
          ...(data.params.length ? { components: [{ type: "body", parameters: data.params.map((text) => ({ type: "text", text })) }] } : {}),
        },
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { messages?: { id: string }[]; error?: { code?: number; message?: string } };
    const wamid = body.messages?.[0]?.id ?? null;
    if (!res.ok || !wamid) {
      await db.from("whatsapp_messages").insert({
        phone, template_name: data.template, status: "failed", created_by: context.userId,
        error_code: String(body.error?.code ?? res.status), error_message: body.error?.message ?? "Send failed",
      });
      return { ok: false as const, skipped: false, error: body.error?.message ?? `HTTP ${res.status}` };
    }
    // A status callback may already have created the row — merge into it.
    const { error } = await db.from("whatsapp_messages").upsert(
      { wamid, phone, template_name: data.template, created_by: context.userId, payload: body as never },
      { onConflict: "wamid" },
    );
    if (error) throw new Error(error.message);
    return { ok: true as const, wamid };
  });
