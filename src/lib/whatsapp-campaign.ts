export type CampaignContact = { phone: string; name: string; source: "whatsapp" | "lead" };

/** Accepts a raw Meta token as well as a pasted `Bearer …` value or quoted secret. */
export function normalizeWhatsAppAccessToken(raw: string | undefined) {
  let token = raw?.trim() ?? "";
  const quote = token[0];
  if ((quote === '"' || quote === "'") && token.endsWith(quote)) {
    token = token.slice(1, -1).trim();
  }
  token = token.replace(/^\/\/\s*/, "");
  return token.replace(/^Bearer\s+/i, "").trim();
}

export type HistoryRow = {
  date: string;
  template: string;
  recipients: number;
  sent: number;
  delivered: number;
  read: number;
  failed: number;
};

/** Digits only, no plus — matches whatsapp_contacts.phone and Graph `to`. */
export function waDigits(raw: string) {
  const digits = raw.trim().replace(/[^\d]/g, "");
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

export function mergeCampaignContacts(
  whatsapp: { phone: string; name: string; opted_out: boolean }[],
  leads: { phone: string | null; name: string | null }[],
): CampaignContact[] {
  const byPhone = new Map<string, CampaignContact>();
  for (const row of whatsapp) {
    if (row.opted_out) continue;
    const phone = waDigits(row.phone);
    if (!phone) continue;
    byPhone.set(phone, { phone, name: row.name.trim() || phone, source: "whatsapp" });
  }
  for (const row of leads) {
    if (!row.phone) continue;
    const phone = waDigits(row.phone);
    if (!phone || byPhone.has(phone)) continue;
    byPhone.set(phone, { phone, name: (row.name ?? "").trim() || phone, source: "lead" });
  }
  return [...byPhone.values()].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
}

export function filterContacts(contacts: CampaignContact[], query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return contacts;
  const digits = q.replace(/\D/g, "");
  return contacts.filter(
    (c) => c.name.toLowerCase().includes(q) || (digits.length > 0 && c.phone.includes(digits)),
  );
}

/** Highest {{n}} in BODY text, or 0 when there are no placeholders. */
export function bodyParamCount(bodyText: string | null | undefined) {
  if (!bodyText) return 0;
  let max = 0;
  for (const match of bodyText.matchAll(/\{\{(\d+)\}\}/g)) {
    max = Math.max(max, Number(match[1]));
  }
  return max;
}

export function buildTemplateParams(count: number, name: string, city: string) {
  if (count <= 0) return [] as string[];
  const values = [name.trim() || "there", city.trim() || "—"];
  return values.slice(0, count);
}

export function aggregateCampaignHistory(
  rows: { created_at: string; template_name: string | null; status: string; phone: string }[],
): HistoryRow[] {
  type Acc = {
    date: string;
    template: string;
    phones: Set<string>;
    sent: number;
    delivered: number;
    read: number;
    failed: number;
  };
  const map = new Map<string, Acc>();
  for (const row of rows) {
    const date = row.created_at.slice(0, 10);
    const template = row.template_name?.trim() || "—";
    const key = `${date}\0${template}`;
    let acc = map.get(key);
    if (!acc) {
      acc = { date, template, phones: new Set(), sent: 0, delivered: 0, read: 0, failed: 0 };
      map.set(key, acc);
    }
    acc.phones.add(row.phone);
    const status = row.status.toLowerCase();
    if (status === "failed") acc.failed += 1;
    else if (status === "read") acc.read += 1;
    else if (status === "delivered") acc.delivered += 1;
    else acc.sent += 1;
  }
  return [...map.values()]
    .map((acc) => ({
      date: acc.date,
      template: acc.template,
      recipients: acc.phones.size,
      sent: acc.sent,
      delivered: acc.delivered,
      read: acc.read,
      failed: acc.failed,
    }))
    .sort((a, b) => (a.date === b.date ? a.template.localeCompare(b.template) : b.date.localeCompare(a.date)));
}

export const SEND_GAP_MS = 50;
