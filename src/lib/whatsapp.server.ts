const STOP_WORDS = ["stop", "стоп", "отписаться", "отписка", "unsubscribe"];
const RANK: Record<string, number> = { accepted: 0, sent: 1, delivered: 2, read: 3, failed: 4 };

export function isStopWord(text: string) {
  return STOP_WORDS.includes(text.trim().toLowerCase());
}

/** Should a status update replace the current one? Older "sent" must not overwrite delivered/read. */
export function shouldAdvance(current: string, next: string) {
  return (RANK[next] ?? 0) > (RANK[current] ?? 0);
}

export async function verifyMetaSignature(raw: string, header: string | null, secret: string) {
  if (!header?.startsWith("sha256=")) return false;
  const { createHmac, timingSafeEqual } = await import("node:crypto");
  const want = Buffer.from(createHmac("sha256", secret).update(raw).digest("hex"));
  const got = Buffer.from(header.slice(7));
  return got.length === want.length && timingSafeEqual(got, want);
}

type Value = {
  contacts?: { wa_id: string; profile?: { name?: string } }[];
  messages?: { id: string; from: string; timestamp?: string; type: string; text?: { body?: string }; button?: { text?: string } }[];
  statuses?: { id: string; status: string; timestamp?: string; recipient_id: string; errors?: { code?: number; title?: string; message?: string }[] }[];
};

export async function applyWhatsAppPayload(payload: unknown) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const entries = (payload as { entry?: { changes?: { value?: Value }[] }[] })?.entry ?? [];
  for (const entry of entries) {
    for (const change of entry.changes ?? []) {
      const v = change.value ?? {};
      const names = new Map((v.contacts ?? []).map((c) => [c.wa_id, c.profile?.name ?? ""]));

      for (const m of v.messages ?? []) {
        const at = m.timestamp ? new Date(Number(m.timestamp) * 1000).toISOString() : new Date().toISOString();
        const body = m.text?.body ?? m.button?.text ?? "";
        const ins = await db.from("whatsapp_inbound").upsert(
          { wamid: m.id, from_phone: m.from, msg_type: m.type, body, payload: m as never, received_at: at },
          { onConflict: "wamid", ignoreDuplicates: true },
        );
        if (ins.error) throw new Error(ins.error.message);
        const stop = isStopWord(body);
        const row: Record<string, unknown> = { phone: m.from, last_inbound_at: at, updated_at: new Date().toISOString() };
        if (names.get(m.from)) row["name"] = names.get(m.from);
        if (stop) Object.assign(row, { opted_out: true, opted_out_at: at });
        const up = await db.from("whatsapp_contacts").upsert(row as never, { onConflict: "phone" });
        if (up.error) throw new Error(up.error.message);
        if (stop) {
          await db.from("broadcast_contacts").update({ status: "opted_out" }).eq("phone_e164", `+${m.from}`);
        }
      }

      for (const s of v.statuses ?? []) {
        const at = s.timestamp ? new Date(Number(s.timestamp) * 1000).toISOString() : null;
        const { data: cur, error } = await db.from("whatsapp_messages").select("id,status").eq("wamid", s.id).maybeSingle();
        if (error) throw new Error(error.message);
        const err = s.errors?.[0];
        if (!cur) {
          // Callback arrived before (or without) our send record — keep it.
          const r = await db.from("whatsapp_messages").insert({
            wamid: s.id, phone: s.recipient_id, status: s.status, status_at: at,
            error_code: err?.code != null ? String(err.code) : null, error_message: err?.message ?? err?.title ?? null,
            payload: s as never,
          });
          if (r.error && r.error.code !== "23505") throw new Error(r.error.message);
          continue;
        }
        if (!shouldAdvance(cur.status, s.status)) continue;
        const r = await db.from("whatsapp_messages").update({
          status: s.status, status_at: at, updated_at: new Date().toISOString(),
          ...(err ? { error_code: err.code != null ? String(err.code) : null, error_message: err.message ?? err.title ?? null } : {}),
        }).eq("id", cur.id);
        if (r.error) throw new Error(r.error.message);
      }
    }
  }
}
