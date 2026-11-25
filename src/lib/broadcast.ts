export const PORTFOLIO_DAILY_LIMIT = 250;
export const TEST_WITHOUT_CONSENT = 2;

const OPT_OUT = new Set(["stop", "unsubscribe", "unsub", "стоп", "отписка", "отписаться"]);

export const TEMPLATE_DRAFTS = [
  {
    id: "calm",
    body: "Hi {{name}}, this is {{sender_name}}. You previously looked at buying a property. Is purchasing real estate abroad still relevant for you? If it is, tell me which countries or types of property you would like to consider. If you would prefer not to hear from me again, please reply STOP.",
  },
  {
    id: "soft",
    body: "Hello {{name}}, greetings from {{sender_name}}. Some time ago you were interested in buying an apartment. Are you still considering property abroad, or has this gone on hold? I can share a few current options if that would still be useful. Reply STOP to opt out of further messages.",
  },
  {
    id: "short",
    body: "Hi {{name}}, {{sender_name}} here. You earlier asked about buying a home. Is buying property abroad still of interest, and if so, which locations would you like to see? Reply STOP if you do not want further messages.",
  },
] as const;

export type ContactStatus = "active" | "do_not_contact" | "opted_out";
export type ImportAction = "insert" | "refresh" | "keep_blocked" | "invalid" | "duplicate";

export type ParsedContact = { phone: string; name: string; source: string };
export type PreviewContact = {
  phone: string | null;
  name: string;
  source: string;
  action: ImportAction;
  status?: string;
};

function splitLine(line: string, delim: string) {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (char === '"') quoted = false;
      else current += char;
    } else if (char === '"') quoted = true;
    else if (char === delim) {
      cells.push(current.trim());
      current = "";
    } else current += char;
  }
  cells.push(current.trim());
  return cells;
}

function delimiter(line: string) {
  if (line.includes(";")) return ";";
  if (line.includes("\t")) return "\t";
  return ",";
}

export function toE164(raw: string, defaultCountry = "971") {
  const compact = raw.trim().replace(/[^\d+]/g, "");
  if (!compact) return null;
  let digits = compact;
  if (digits.startsWith("+")) digits = digits.slice(1);
  else if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = `${defaultCountry}${digits.slice(1)}`;
  else if (digits.length <= 10) digits = `${defaultCountry}${digits}`;
  if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
  return `+${digits}`;
}

export function parseContactTable(text: string, source = "csv") {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const first = lines[0];
  if (!first) return [] as ParsedContact[];
  const delim = delimiter(first);
  const table = lines.map((line) => splitLine(line, delim));
  const headerRow = table[0] ?? [];
  const header = headerRow.map((cell) => cell.toLowerCase());
  const phoneAt = header.findIndex((cell) => /phone|tel|whatsapp|mobile|номер/.test(cell));
  const nameAt = header.findIndex((cell) => /name|имя|fio|фио/.test(cell));
  const sourceAt = header.findIndex((cell) => /source|источник/.test(cell));
  const body = phoneAt >= 0 ? table.slice(1) : table;
  const phoneIndex = phoneAt >= 0 ? phoneAt : 0;
  const nameIndex = nameAt >= 0 ? nameAt : 1;
  return body
    .map((cells) => ({
      phone: cells[phoneIndex] ?? "",
      name: cells[nameIndex] ?? "",
      source: (sourceAt >= 0 ? cells[sourceAt] : "") || source,
    }))
    .filter((row) => row.phone || row.name);
}

export function previewImport(
  rows: ParsedContact[],
  existing: { phone_e164: string; status: string }[],
  defaultCountry = "971",
) {
  const known = new Map(existing.map((row) => [row.phone_e164, row.status]));
  const seen = new Set<string>();
  return rows.map((row) => {
    const phone = toE164(row.phone, defaultCountry);
    if (!phone) return { ...row, phone: null, action: "invalid" as const };
    if (seen.has(phone)) return { ...row, phone, action: "duplicate" as const };
    seen.add(phone);
    const status = known.get(phone);
    if (status === "do_not_contact" || status === "opted_out") {
      return { ...row, phone, action: "keep_blocked" as const, status };
    }
    if (status) return { ...row, phone, action: "refresh" as const, status };
    return { ...row, phone, action: "insert" as const };
  });
}

export function isOptOut(text: string) {
  const normalized = text.trim().toLowerCase().replace(/[.!]+$/g, "");
  return OPT_OUT.has(normalized) || normalized === "no longer interested";
}

export function planTestBatch(input: {
  contacts: { id: string; status: string; consent: boolean }[];
  templateApproved: boolean;
  requested: number;
}) {
  if (!input.templateApproved) return { ok: false as const, reason: "not_approved" as const };
  const active = input.contacts.filter((contact) => contact.status === "active");
  const consented = active.filter((contact) => contact.consent);
  const pool = consented.length ? consented : active;
  const cap = consented.length
    ? Math.min(Math.max(input.requested, 0), PORTFOLIO_DAILY_LIMIT)
    : Math.min(Math.max(input.requested, 0), TEST_WITHOUT_CONSENT);
  const contactIds = pool.slice(0, cap).map((contact) => contact.id);
  if (!contactIds.length) return { ok: false as const, reason: "none" as const };
  return { ok: true as const, status: "sent_test" as const, contactIds };
}
