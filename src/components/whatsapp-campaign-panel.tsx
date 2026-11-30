import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";
import { listWhatsAppTemplates, whatsappSend } from "@/lib/whatsapp.functions";
import {
  SEND_GAP_MS,
  aggregateCampaignHistory,
  buildTemplateParams,
  filterContacts,
  mergeCampaignContacts,
  waDigits,
  type CampaignContact,
} from "@/lib/whatsapp-campaign";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const copy = {
  ru: {
    title: "Кампания WhatsApp",
    lead: "Одобренные шаблоны Meta. Сообщения уходят через Cloud API.",
    adminOnly: "Кампания доступна только администратору.",
    template: "Шаблон",
    chooseTemplate: "Выберите шаблон",
    var1: "{{1}} — имя контакта (подставляется само)",
    var2: "{{2}} — город",
    cityPh: "Dubai",
    search: "Поиск контактов",
    selectAll: "Выбрать все",
    clear: "Снять все",
    recipients: "Получатели",
    none: "Нет контактов для рассылки",
    testPhone: "Тест себе",
    testPh: "+9715… или свой номер",
    sendTest: "Отправить тест себе",
    sendCampaign: "Запустить кампанию",
    confirmTitle: "Отправить кампанию?",
    confirmBody: "Сообщение уйдёт выбранным получателям.",
    confirm: "Отправить",
    cancel: "Отмена",
    progress: "Отправка",
    history: "История",
    date: "Дата",
    tpl: "Шаблон",
    count: "Получатели",
    sent: "sent",
    delivered: "delivered",
    read: "read",
    failed: "failed",
    emptyHistory: "Пока нет отправок",
    needTemplate: "Выберите шаблон",
    needCity: "Укажите город для {{2}}",
    needTest: "Укажите свой номер для теста",
    needRecipients: "Выберите хотя бы одного получателя",
    testOk: "Тест отправлен",
    campaignOk: "Кампания завершена",
    skipped: "пропущено",
  },
  en: {
    title: "WhatsApp campaign",
    lead: "Approved Meta templates. Messages go through Cloud API.",
    adminOnly: "Only an admin can run a campaign.",
    template: "Template",
    chooseTemplate: "Choose a template",
    var1: "{{1}} — contact name (filled automatically)",
    var2: "{{2}} — city",
    cityPh: "Dubai",
    search: "Search contacts",
    selectAll: "Select all",
    clear: "Clear",
    recipients: "Recipients",
    none: "No contacts to message",
    testPhone: "Test to me",
    testPh: "+9715… or your number",
    sendTest: "Send test to me",
    sendCampaign: "Send campaign",
    confirmTitle: "Send campaign?",
    confirmBody: "The message will go to the selected recipients.",
    confirm: "Send",
    cancel: "Cancel",
    progress: "Sending",
    history: "History",
    date: "Date",
    tpl: "Template",
    count: "Recipients",
    sent: "sent",
    delivered: "delivered",
    read: "read",
    failed: "failed",
    emptyHistory: "No sends yet",
    needTemplate: "Choose a template",
    needCity: "Enter a city for {{2}}",
    needTest: "Enter your number for the test",
    needRecipients: "Select at least one recipient",
    testOk: "Test sent",
    campaignOk: "Campaign finished",
    skipped: "skipped",
  },
} as const;

async function loadAdminFlag() {
  const { data: user, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  const id = user.user?.id;
  if (!id) return false;
  const { data, error } = await supabase.rpc("is_team_admin", { _user_id: id });
  if (error) throw error;
  return data === true;
}

async function loadCampaignData() {
  const [contacts, leads, messages] = await Promise.all([
    supabase.from("whatsapp_contacts").select("phone,name,opted_out").order("name"),
    supabase.from("leads").select("phone,name").not("phone", "is", null),
    supabase
      .from("whatsapp_messages")
      .select("created_at,template_name,status,phone")
      .order("created_at", { ascending: false })
      .limit(500),
  ]);
  const error = contacts.error || leads.error || messages.error;
  if (error) throw error;
  return {
    contacts: mergeCampaignContacts(contacts.data ?? [], leads.data ?? []),
    history: aggregateCampaignHistory(messages.data ?? []),
  };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function WhatsAppCampaignPanel() {
  const { locale } = useI18n();
  const s = copy[locale];
  const qc = useQueryClient();
  const listTemplates = useServerFn(listWhatsAppTemplates);
  const send = useServerFn(whatsappSend);

  const adminQ = useQuery({ queryKey: ["whatsapp-admin"], queryFn: loadAdminFlag });
  const dataQ = useQuery({
    queryKey: ["whatsapp-campaign"],
    queryFn: loadCampaignData,
    enabled: adminQ.data === true,
  });
  const templatesQ = useQuery({
    queryKey: ["whatsapp-templates"],
    queryFn: () => listTemplates(),
    enabled: adminQ.data === true,
  });

  const [templateKey, setTemplateKey] = useState("");
  const [city, setCity] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [testPhone, setTestPhone] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number; ok: number; fail: number; skipped: number } | null>(null);

  const templates = templatesQ.data ?? [];
  useEffect(() => {
    if (templateKey || !templates.length) return;
    const preferred =
      templates.find((t) => t.name === "hello_world") ??
      templates.find((t) => t.name === "relesta_property_offer") ??
      templates[0];
    if (preferred) setTemplateKey(`${preferred.name}::${preferred.language}`);
  }, [templateKey, templates]);
  const active = templates.find((t) => `${t.name}::${t.language}` === templateKey) ?? templates[0];
  const contacts = dataQ.data?.contacts ?? [];
  const visible = useMemo(() => filterContacts(contacts, search), [contacts, search]);

  const toggle = (phone: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(phone)) next.delete(phone);
      else next.add(phone);
      return next;
    });
  };
  const selectVisible = () => setSelected(new Set(visible.map((c) => c.phone)));
  const clearSelected = () => setSelected(new Set());

  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: ["whatsapp-campaign"] });
    await qc.invalidateQueries({ queryKey: ["whatsapp-templates"] });
  };

  const ensureTemplate = () => {
    if (!active) throw new Error(s.needTemplate);
    if (active.paramCount >= 2 && !city.trim()) throw new Error(s.needCity);
    return active;
  };

  const sendOne = async (to: string, name: string) => {
    const tpl = ensureTemplate();
    return send({
      data: {
        to,
        template: tpl.name,
        language: tpl.language,
        params: buildTemplateParams(tpl.paramCount, name, city),
      },
    });
  };

  const runBatch = async (targets: CampaignContact[]) => {
    setBusy(true);
    setProgress({ done: 0, total: targets.length, ok: 0, fail: 0, skipped: 0 });
    let ok = 0;
    let fail = 0;
    let skipped = 0;
    try {
      for (let i = 0; i < targets.length; i++) {
        const target = targets[i]!;
        try {
          const result = await sendOne(target.phone, target.name);
          if (result.ok) ok += 1;
          else if (result.skipped) skipped += 1;
          else fail += 1;
        } catch {
          fail += 1;
        }
        setProgress({ done: i + 1, total: targets.length, ok, fail, skipped });
        if (i < targets.length - 1) await sleep(SEND_GAP_MS);
      }
      await refresh();
      return { ok, fail, skipped };
    } finally {
      setBusy(false);
    }
  };

  const onTest = async () => {
    try {
      ensureTemplate();
      const phone = waDigits(testPhone);
      if (!phone) throw new Error(s.needTest);
      setBusy(true);
      setProgress({ done: 0, total: 1, ok: 0, fail: 0, skipped: 0 });
      const result = await sendOne(phone, "there");
      setProgress({
        done: 1,
        total: 1,
        ok: result.ok ? 1 : 0,
        fail: !result.ok && !result.skipped ? 1 : 0,
        skipped: result.skipped ? 1 : 0,
      });
      if (!result.ok) throw new Error(result.error ?? "Send failed");
      toast.success(s.testOk);
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  const onCampaign = async () => {
    const targets = contacts.filter((c) => selected.has(c.phone));
    if (!targets.length) {
      toast.error(s.needRecipients);
      return;
    }
    setConfirmOpen(false);
    try {
      ensureTemplate();
      const result = await runBatch(targets);
      toast.success(`${s.campaignOk}: ${result.ok} ok, ${result.fail} fail, ${result.skipped} ${s.skipped}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error));
    }
  };

  if (adminQ.isLoading) {
    return <div className="mx-4 h-24 animate-pulse rounded-lg bg-muted md:mx-8" />;
  }
  if (!adminQ.data) {
    return (
      <section className="mx-4 max-w-3xl space-y-2 md:mx-8">
        <h2 className="font-display text-2xl">{s.title}</h2>
        <p className="text-muted-foreground">{s.adminOnly}</p>
      </section>
    );
  }

  const selectedCount = selected.size;

  return (
    <section className="mx-4 max-w-3xl space-y-6 border-b border-border/60 pb-8 md:mx-8">
      <div>
        <h2 className="font-display text-2xl">{s.title}</h2>
        <p className="mt-1 text-muted-foreground">{s.lead}</p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="wa-template">{s.template}</Label>
        <select
          id="wa-template"
          className="h-9 w-full rounded-md border border-input bg-transparent px-3"
          value={active ? `${active.name}::${active.language}` : ""}
          onChange={(event) => setTemplateKey(event.target.value)}
          disabled={busy || templatesQ.isLoading}
        >
          {!active && <option value="">{s.chooseTemplate}</option>}
          {templates.map((tpl) => (
            <option key={`${tpl.name}::${tpl.language}`} value={`${tpl.name}::${tpl.language}`}>
              {tpl.name} ({tpl.language})
            </option>
          ))}
        </select>
        {templatesQ.error && (
          <p className="text-sm text-destructive">{templatesQ.error instanceof Error ? templatesQ.error.message : String(templatesQ.error)}</p>
        )}
        {active?.bodyText ? <p className="whitespace-pre-wrap text-muted-foreground">{active.bodyText}</p> : null}
        <p className="text-muted-foreground">{s.var1}</p>
        {(active?.paramCount ?? 0) >= 2 && (
          <div className="space-y-1">
            <Label htmlFor="wa-city">{s.var2}</Label>
            <Input id="wa-city" value={city} onChange={(event) => setCity(event.target.value)} placeholder={s.cityPh} disabled={busy} />
          </div>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <Label htmlFor="wa-search">{s.recipients}</Label>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={selectVisible} disabled={busy || !visible.length}>
              {s.selectAll}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={clearSelected} disabled={busy || !selectedCount}>
              {s.clear}
            </Button>
          </div>
        </div>
        <Input id="wa-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={s.search} disabled={busy} />
        {dataQ.isLoading ? (
          <div className="h-24 animate-pulse rounded-lg bg-muted" />
        ) : visible.length === 0 ? (
          <p className="text-muted-foreground">{s.none}</p>
        ) : (
          <ul className="max-h-64 divide-y overflow-y-auto border-y">
            {visible.map((contact) => (
              <li key={contact.phone} className="flex items-start gap-2 py-2">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={selected.has(contact.phone)}
                  onChange={() => toggle(contact.phone)}
                  disabled={busy}
                  aria-label={contact.phone}
                />
                <span className="min-w-0 break-words">
                  {contact.name}{" "}
                  <span className="font-mono text-muted-foreground">+{contact.phone}</span>
                  <span className="ml-2 font-mono text-xs text-primary">{contact.source}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="font-mono text-xs text-muted-foreground">{selectedCount}/{contacts.length}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="space-y-1">
          <Label htmlFor="wa-test">{s.testPhone}</Label>
          <Input id="wa-test" value={testPhone} onChange={(event) => setTestPhone(event.target.value)} placeholder={s.testPh} disabled={busy} />
        </div>
        <Button type="button" variant="outline" className="self-end" onClick={() => void onTest()} disabled={busy}>
          {s.sendTest}
        </Button>
      </div>

      <Button type="button" onClick={() => setConfirmOpen(true)} disabled={busy || !selectedCount}>
        {s.sendCampaign} ({selectedCount})
      </Button>

      {progress && (
        <p className="font-mono text-sm text-primary">
          {s.progress}: {progress.done}/{progress.total} · ok {progress.ok} · fail {progress.fail} · {s.skipped} {progress.skipped}
        </p>
      )}

      <div className="space-y-2">
        <h3 className="font-display text-xl">{s.history}</h3>
        {!dataQ.data?.history.length ? (
          <p className="text-muted-foreground">{s.emptyHistory}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[32rem] text-left text-sm">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">{s.date}</th>
                  <th className="py-2 pr-3 font-medium">{s.tpl}</th>
                  <th className="py-2 pr-3 font-medium">{s.count}</th>
                  <th className="py-2 pr-3 font-medium">{s.sent}</th>
                  <th className="py-2 pr-3 font-medium">{s.delivered}</th>
                  <th className="py-2 pr-3 font-medium">{s.read}</th>
                  <th className="py-2 font-medium">{s.failed}</th>
                </tr>
              </thead>
              <tbody>
                {dataQ.data.history.map((row) => (
                  <tr key={`${row.date}-${row.template}`} className="border-b border-border/50">
                    <td className="py-2 pr-3 font-mono text-xs">{row.date}</td>
                    <td className="py-2 pr-3">{row.template}</td>
                    <td className="py-2 pr-3 font-mono">{row.recipients}</td>
                    <td className="py-2 pr-3 font-mono">{row.sent}</td>
                    <td className="py-2 pr-3 font-mono">{row.delivered}</td>
                    <td className="py-2 pr-3 font-mono">{row.read}</td>
                    <td className="py-2 font-mono">{row.failed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{s.confirmTitle}</DialogTitle>
            <DialogDescription>
              {s.confirmBody} {selectedCount}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmOpen(false)}>
              {s.cancel}
            </Button>
            <Button type="button" onClick={() => void onCampaign()} disabled={busy}>
              {s.confirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
