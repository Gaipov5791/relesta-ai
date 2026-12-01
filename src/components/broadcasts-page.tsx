import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  TEMPLATE_DRAFTS,
  isOptOut,
  parseContactTable,
  planTestBatch,
  previewImport,
  toE164,
} from "@/lib/broadcast";
import { WhatsAppCampaignPanel } from "@/components/whatsapp-campaign-panel";
import { WhatsAppDialogs } from "@/components/whatsapp-dialogs";

const copy = {
  ru: {
    pageTitle: "Рассылки и диалоги WhatsApp",
    title: "Рассылка WhatsApp",
    lead: "Тестовый режим. Сообщения записываются как sent_test и никуда не отправляются.",
    partner: "Партнёр",
    partnerPh: "Название партнёра",
    addPartner: "Добавить",
    choose: "Выберите партнёра",
    import: "Импорт базы",
    importHint: "CSV с колонками phone и name. Файл Excel сохраните как CSV.",
    source: "Источник",
    consent: "Партнёр подтвердил согласие этих людей на контакт в WhatsApp",
    preview: "Превью",
    save: "Записать контакты",
    empty: "Пока пусто",
    template: "Шаблон",
    approve: "Утвердить текст",
    approved: "Текст утверждён",
    draft: "Черновик",
    launch: "Прогнать тест",
    batch: "Сколько номеров в этом прогоне",
    reply: "Записать ответ",
    replyPh: "Текст ответа",
    record: "Сохранить ответ",
    contacts: "Контакты",
    saved: "Контакты записаны",
    launched: "Тест записан, наружу ничего не ушло",
    opted: "Номер больше не получит рассылку",
    leadSaved: "Ответ записан как лид",
    needPartner: "Сначала выберите партнёра",
    needText: "Нужен текст шаблона",
    xlsx: "Сохраните лист Excel как CSV и загрузите его",
    notApproved: "Сначала утвердите текст",
    none: "Нет номеров для теста",
    insert: "новые",
    refresh: "обновить",
    blocked: "не трогать",
    invalid: "не номер",
    duplicate: "повторы",
  },
  en: {
    pageTitle: "WhatsApp broadcasts & conversations",
    title: "WhatsApp broadcast",
    lead: "Test mode. Messages are stored as sent_test and nothing is sent outside.",
    partner: "Partner",
    partnerPh: "Partner name",
    addPartner: "Add",
    choose: "Choose a partner",
    import: "Import a list",
    importHint: "CSV with phone and name columns. Save an Excel sheet as CSV.",
    source: "Source",
    consent: "The partner confirmed these people agreed to be contacted on WhatsApp",
    preview: "Preview",
    save: "Save contacts",
    empty: "Nothing yet",
    template: "Template",
    approve: "Approve text",
    approved: "Text approved",
    draft: "Draft",
    launch: "Run test",
    batch: "How many numbers in this run",
    reply: "Record a reply",
    replyPh: "Reply text",
    record: "Save reply",
    contacts: "Contacts",
    saved: "Contacts saved",
    launched: "Test stored. Nothing was sent outside",
    opted: "This number will not receive another broadcast",
    leadSaved: "Reply stored as a lead",
    needPartner: "Choose a partner first",
    needText: "A template needs text",
    xlsx: "Save the Excel sheet as CSV, then upload that file",
    notApproved: "Approve the text first",
    none: "No numbers available for a test",
    insert: "new",
    refresh: "update",
    blocked: "left blocked",
    invalid: "not a number",
    duplicate: "duplicates",
  },
} as const;

async function loadBroadcasts() {
  const [partners, contacts, templates] = await Promise.all([
    supabase.from("partners").select("id,name").order("name"),
    supabase
      .from("broadcast_contacts")
      .select("id,partner_id,phone_e164,name,status,consent,source")
      .order("imported_at", { ascending: false }),
    supabase
      .from("message_templates")
      .select("id,partner_id,body,approval_status,locale")
      .order("created_at", { ascending: false }),
  ]);
  const error = partners.error || contacts.error || templates.error;
  if (error) throw error;
  return {
    partners: partners.data ?? [],
    contacts: contacts.data ?? [],
    templates: templates.data ?? [],
  };
}

export function BroadcastsPage() {
  const { locale } = useI18n();
  const s = copy[locale];
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["broadcasts"], queryFn: loadBroadcasts });
  const [partnerId, setPartnerId] = useState("");
  const [partnerName, setPartnerName] = useState("");
  const [table, setTable] = useState("");
  const [source, setSource] = useState("partner-csv");
  const [consent, setConsent] = useState(false);
  const [body, setBody] = useState<string>(TEMPLATE_DRAFTS[0].body);
  const [templateId, setTemplateId] = useState("");
  const [batch, setBatch] = useState(2);
  const [replyPhone, setReplyPhone] = useState("");
  const [replyText, setReplyText] = useState("");

  const selectedPartner = partnerId || q.data?.partners[0]?.id || "";
  const contacts = (q.data?.contacts ?? []).filter(
    (contact) => contact.partner_id === selectedPartner,
  );
  const templates = (q.data?.templates ?? []).filter(
    (template) => template.partner_id === selectedPartner,
  );
  const activeTemplate = templates.find((template) => template.id === templateId) ?? templates[0];
  useEffect(() => {
    if (!templateId && templates[0]) {
      setTemplateId(templates[0].id);
      setBody(templates[0].body);
    }
  }, [templateId, templates]);

  const preview = useMemo(
    () =>
      previewImport(
        parseContactTable(table, source),
        contacts.map((contact) => ({ phone_e164: contact.phone_e164, status: contact.status })),
      ),
    [table, source, contacts],
  );
  const count = (action: (typeof preview)[number]["action"]) =>
    preview.filter((row) => row.action === action).length;
  const plan = planTestBatch({
    contacts: contacts.map((contact) => ({
      id: contact.id,
      status: contact.status,
      consent: contact.consent,
    })),
    templateApproved: activeTemplate?.approval_status === "approved",
    requested: batch,
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ["broadcasts"] });
  const addPartner = useMutation({
    mutationFn: async () => {
      const name = partnerName.trim();
      if (!name) throw new Error(s.needPartner);
      const { data, error } = await supabase
        .from("partners")
        .insert({ name })
        .select("id")
        .single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: (id) => {
      setPartnerId(id);
      setPartnerName("");
      refresh();
    },
    onError: (error) => toast.error(error.message),
  });
  const saveContacts = useMutation({
    mutationFn: async () => {
      if (!selectedPartner) throw new Error(s.needPartner);
      const { data: user } = await supabase.auth.getUser();
      const now = new Date().toISOString();
      const inserts = preview.filter((row) => row.action === "insert" && row.phone);
      const updates = preview.filter((row) => row.action === "refresh" && row.phone);
      if (inserts.length) {
        const { error } = await supabase.from("broadcast_contacts").insert(
          inserts.map((row) => ({
            partner_id: selectedPartner,
            phone_e164: row.phone!,
            name: row.name,
            source: row.source || source,
            consent,
            consent_confirmed_by: consent ? (user.user?.id ?? null) : null,
            consent_confirmed_at: consent ? now : null,
            locale: "en",
            status: "active",
          })),
        );
        if (error) throw error;
      }
      for (const row of updates) {
        const { error } = await supabase
          .from("broadcast_contacts")
          .update({
            name: row.name,
            source: row.source || source,
            ...(consent
              ? {
                  consent: true,
                  consent_confirmed_by: user.user?.id ?? null,
                  consent_confirmed_at: now,
                }
              : {}),
          })
          .eq("phone_e164", row.phone!)
          .eq("status", "active");
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(s.saved);
      setTable("");
      refresh();
    },
    onError: (error) => toast.error(error.message),
  });
  const saveTemplate = useMutation({
    mutationFn: async (approval: "draft" | "approved") => {
      if (!selectedPartner) throw new Error(s.needPartner);
      const text = (activeTemplate && templateId ? body : body).trim();
      if (!text) throw new Error(s.needText);
      if (activeTemplate && templateId) {
        const { error } = await supabase
          .from("message_templates")
          .update({
            body: text,
            approval_status: approval,
            locale: "en",
            variables: ["name", "sender_name"],
          })
          .eq("id", activeTemplate.id);
        if (error) throw error;
        return activeTemplate.id;
      }
      const { data, error } = await supabase
        .from("message_templates")
        .insert({
          partner_id: selectedPartner,
          body: text,
          locale: "en",
          variables: ["name", "sender_name"],
          approval_status: approval,
        })
        .select("id")
        .single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: (id) => {
      setTemplateId(id);
      refresh();
    },
    onError: (error) => toast.error(error.message),
  });
  const launch = useMutation({
    mutationFn: async () => {
      if (!selectedPartner || !activeTemplate) throw new Error(s.needText);
      if (body.trim() !== activeTemplate.body || activeTemplate.approval_status !== "approved")
        throw new Error(s.notApproved);
      if (!plan.ok) throw new Error(plan.reason === "not_approved" ? s.notApproved : s.none);
      const { data: campaign, error: campaignError } = await supabase
        .from("broadcast_campaigns")
        .insert({
          partner_id: selectedPartner,
          message_template_id: activeTemplate.id,
          batch_size: plan.contactIds.length,
          daily_limit: 250,
          test_mode: true,
        })
        .select("id")
        .single();
      if (campaignError) throw campaignError;
      const now = new Date().toISOString();
      const { data: messages, error: messageError } = await supabase
        .from("broadcast_messages")
        .insert(
          plan.contactIds.map((contactId) => ({
            campaign_id: campaign.id,
            contact_id: contactId,
            status: "sent_test",
            sent_at: now,
          })),
        )
        .select("id");
      if (messageError) throw messageError;
      const { error: deliveryError } = await supabase.from("deliveries").insert(
        (messages ?? []).map((message) => ({
          broadcast_message_id: message.id,
          platform: "whatsapp",
          status: "sent_test",
          sent_at: now,
        })),
      );
      if (deliveryError) throw deliveryError;
    },
    onSuccess: () => toast.success(s.launched),
    onError: (error) => toast.error(error.message),
  });
  const recordReply = useMutation({
    mutationFn: async () => {
      const phone = toE164(replyPhone);
      const contact = contacts.find((item) => item.phone_e164 === phone);
      if (!phone || !contact) throw new Error(s.none);
      if (isOptOut(replyText)) {
        const { error } = await supabase
          .from("broadcast_contacts")
          .update({ status: "opted_out" })
          .eq("id", contact.id);
        if (error) throw error;
        await supabase
          .from("broadcast_messages")
          .update({ status: "opted_out" })
          .eq("contact_id", contact.id)
          .eq("status", "sent_test");
        return "opted" as const;
      }
      const { data: existing, error: findError } = await supabase
        .from("leads")
        .select("id")
        .eq("phone", phone)
        .limit(1);
      if (findError) throw findError;
      if (existing?.[0]) {
        const { error } = await supabase
          .from("leads")
          .update({ funnel_stage: "talk", broadcast_contact_id: contact.id, notes: replyText })
          .eq("id", existing[0].id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("leads").insert({
          name: contact.name || phone,
          phone,
          funnel_stage: "talk",
          broadcast_contact_id: contact.id,
          notes: replyText,
          status: "new",
        });
        if (error) throw error;
      }
      return "lead" as const;
    },
    onSuccess: (kind) => {
      toast.success(kind === "opted" ? s.opted : s.leadSaved);
      setReplyText("");
      refresh();
      qc.invalidateQueries({ queryKey: ["board"] });
    },
    onError: (error) => toast.error(error.message),
  });

  const readFile = async (file: File) => {
    if (file.name.toLowerCase().endsWith(".xlsx") || file.name.toLowerCase().endsWith(".xls")) {
      toast.error(s.xlsx);
      return;
    }
    setTable(await file.text());
  };

  return (
    <div className="text-[13px]">
      <header className="px-4 pb-2 pt-8 md:px-8">
        <h1 className="break-words font-display text-3xl md:text-4xl">{s.pageTitle}</h1>
      </header>
      <div className="pt-4">
        <WhatsAppDialogs />
      </div>
      <div className="pt-8">
        <WhatsAppCampaignPanel />
      </div>
      <main className="max-w-3xl space-y-8 p-4 md:p-8">
        <div className="space-y-2">
          <h2 className="font-display text-2xl">{s.title}</h2>
          <p className="text-muted-foreground">{s.lead}</p>
        </div>
        <section className="space-y-3">
          <h2 className="font-display text-2xl">{s.partner}</h2>
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
            <Input
              value={partnerName}
              onChange={(event) => setPartnerName(event.target.value)}
              placeholder={s.partnerPh}
            />
            <Button
              type="button"
              onClick={() => addPartner.mutate()}
              disabled={addPartner.isPending}
            >
              {s.addPartner}
            </Button>
          </div>
          <select
            className="h-9 w-full rounded-md border border-input bg-transparent px-3"
            value={selectedPartner}
            onChange={(event) => {
              setPartnerId(event.target.value);
              setTemplateId("");
            }}
            aria-label={s.partner}
          >
            <option value="">{s.choose}</option>
            {q.data?.partners.map((partner) => (
              <option key={partner.id} value={partner.id}>
                {partner.name}
              </option>
            ))}
          </select>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-2xl">{s.import}</h2>
          <p className="text-muted-foreground">{s.importHint}</p>
          <Label htmlFor="source">{s.source}</Label>
          <Input id="source" value={source} onChange={(event) => setSource(event.target.value)} />
          <Textarea
            rows={6}
            value={table}
            onChange={(event) => setTable(event.target.value)}
            placeholder={"phone,name\n0501234567,Ada"}
          />
          <Input
            type="file"
            accept=".csv,.txt,.tsv,text/csv"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void readFile(file);
            }}
          />
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              className="mt-1"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
            />
            <span>{s.consent}</span>
          </label>
          {preview.length > 0 && (
            <p>
              {s.preview}: {count("insert")} {s.insert}, {count("refresh")} {s.refresh},{" "}
              {count("keep_blocked")} {s.blocked}, {count("invalid")} {s.invalid},{" "}
              {count("duplicate")} {s.duplicate}
            </p>
          )}
          <Button
            type="button"
            onClick={() => saveContacts.mutate()}
            disabled={
              saveContacts.isPending ||
              !preview.some((row) => row.action === "insert" || row.action === "refresh")
            }
          >
            {s.save}
          </Button>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-2xl">{s.template}</h2>
          <div className="flex flex-wrap gap-2">
            {TEMPLATE_DRAFTS.map((draft) => (
              <Button
                key={draft.id}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setBody(draft.body)}
              >
                {draft.id}
              </Button>
            ))}
          </div>
          <Textarea rows={6} value={body} onChange={(event) => setBody(event.target.value)} />
          <p className="text-muted-foreground">
            {activeTemplate?.approval_status === "approved" ? s.approved : s.draft}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => saveTemplate.mutate("draft")}
              disabled={saveTemplate.isPending}
            >
              {s.draft}
            </Button>
            <Button
              type="button"
              onClick={() => saveTemplate.mutate("approved")}
              disabled={saveTemplate.isPending}
            >
              {s.approve}
            </Button>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-2xl">{s.launch}</h2>
          <Label htmlFor="batch">{s.batch}</Label>
          <Input
            id="batch"
            type="number"
            min={1}
            max={250}
            value={batch}
            onChange={(event) => setBatch(Number(event.target.value))}
          />
          <Button
            type="button"
            onClick={() => launch.mutate()}
            disabled={launch.isPending || !plan.ok}
          >
            {s.launch}
          </Button>
          {!plan.ok && (
            <p className="text-muted-foreground">
              {plan.reason === "not_approved" ? s.notApproved : s.none}
            </p>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-2xl">{s.reply}</h2>
          <Input
            value={replyPhone}
            onChange={(event) => setReplyPhone(event.target.value)}
            placeholder="+971501234567"
          />
          <Textarea
            rows={3}
            value={replyText}
            onChange={(event) => setReplyText(event.target.value)}
            placeholder={s.replyPh}
          />
          <Button
            type="button"
            onClick={() => recordReply.mutate()}
            disabled={recordReply.isPending || !replyText.trim()}
          >
            {s.record}
          </Button>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-2xl">{s.contacts}</h2>
          {q.isLoading ? (
            <div className="h-12 animate-pulse rounded-lg bg-muted" />
          ) : contacts.length === 0 ? (
            <p className="text-muted-foreground">{s.empty}</p>
          ) : (
            <ul className="divide-y border-y">
              {contacts.map((contact) => (
                <li key={contact.id} className="grid gap-1 py-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                  <span className="break-words">
                    {contact.name || "—"}{" "}
                    <span className="font-mono text-muted-foreground">{contact.phone_e164}</span>
                  </span>
                  <span className="font-mono text-xs text-primary">
                    {contact.status}
                    {contact.consent ? " · consent" : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
