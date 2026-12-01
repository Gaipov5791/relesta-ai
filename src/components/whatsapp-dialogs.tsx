import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, RefreshCw, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { whatsappSend } from "@/lib/whatsapp.functions";
import { outgoingText, replyWindow } from "@/lib/whatsapp-chat";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const copy = {
  ru: {
    title: "Входящие диалоги",
    search: "Поиск по имени или номеру",
    empty: "Входящих диалогов пока нет",
    choose: "Выберите диалог",
    noMessages: "Сообщений пока нет",
    refresh: "Обновить диалоги",
    older: "Предыдущие сообщения",
    more: "Ещё контакты",
    reply: "Ответ в WhatsApp",
    send: "Отправить ответ",
    sending: "Отправляется…",
    accepted: "Принято Meta",
    sent: "Отправлено",
    delivered: "Доставлено",
    read: "Прочитано",
    failed: "Ошибка",
    closed: "24-часовое окно закрыто — нужен одобренный шаблон",
    opted: "Контакт отписался — отправка заблокирована",
    window: "Можно ответить ещё",
    admin: "Диалоги доступны только администраторам",
    retry: "Повторить загрузку",
    loadError: "Не удалось загрузить сообщения",
    unknown: "Текст предыдущей отправки не сохранён",
    template: "Шаблон",
    id: "ID сообщения",
    error: "Не удалось отправить ответ",
    hours: "ч",
    minutes: "мин",
  },
  en: {
    title: "Incoming conversations",
    search: "Search name or phone",
    empty: "No incoming conversations yet",
    choose: "Choose a conversation",
    noMessages: "No messages yet",
    refresh: "Refresh conversations",
    older: "Older messages",
    more: "More contacts",
    reply: "WhatsApp reply",
    send: "Send reply",
    sending: "Sending…",
    accepted: "Accepted by Meta",
    sent: "Sent",
    delivered: "Delivered",
    read: "Read",
    failed: "Failed",
    closed: "24-hour window closed — an approved template is required",
    opted: "Contact opted out — sending blocked",
    window: "Reply window remaining",
    admin: "Conversations are available to admins only",
    retry: "Retry loading",
    loadError: "Could not load messages",
    unknown: "Previous message text was not saved",
    template: "Template",
    id: "Message ID",
    error: "Could not send reply",
    hours: "h",
    minutes: "min",
  },
};

async function isAdmin() {
  const { data: user, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!user.user) return false;
  const result = await supabase.rpc("is_team_admin", { _user_id: user.user.id });
  if (result.error) throw result.error;
  return result.data === true;
}

async function loadContacts(limit: number) {
  const result = await supabase
    .from("whatsapp_contacts")
    .select("phone,name,opted_out,last_inbound_at")
    .not("last_inbound_at", "is", null)
    .order("last_inbound_at", { ascending: false })
    .order("phone")
    .limit(limit);
  if (result.error) throw result.error;
  return result.data;
}

async function loadHistory(phone: string, limit: number) {
  const [inbound, outbound] = await Promise.all([
    supabase
      .from("whatsapp_inbound")
      .select("id,wamid,body,msg_type,received_at")
      .eq("from_phone", phone)
      .order("received_at", { ascending: false })
      .order("id")
      .limit(limit),
    supabase
      .from("whatsapp_messages")
      .select("id,wamid,payload,template_name,status,error_code,error_message,created_at")
      .eq("phone", phone)
      .order("created_at", { ascending: false })
      .order("id")
      .limit(limit),
  ]);
  if (inbound.error) throw inbound.error;
  if (outbound.error) throw outbound.error;
  const messages = [
    ...(inbound.data ?? []).map((m) => ({
      id: m.id,
      wamid: m.wamid,
      text: m.body,
      type: m.msg_type,
      time: m.received_at,
      outgoing: false,
      status: "",
      error: "",
      errorCode: "",
      template: "",
    })),
    ...(outbound.data ?? []).map((m) => ({
      id: m.id,
      wamid: m.wamid,
      text: outgoingText(m.payload),
      type: "text",
      time: m.created_at,
      outgoing: true,
      status: m.status,
      error: m.error_message,
      errorCode: m.error_code,
      template: m.template_name,
    })),
  ].sort((a, b) => a.time.localeCompare(b.time) || a.id.localeCompare(b.id));
  return { messages, hasOlder: inbound.data?.length === limit || outbound.data?.length === limit };
}

export function WhatsAppDialogs() {
  const { locale } = useI18n();
  const s = copy[locale];
  const qc = useQueryClient();
  const send = useServerFn(whatsappSend);
  const [contactLimit, setContactLimit] = useState(100);
  const [historyLimit, setHistoryLimit] = useState(50);
  const [phone, setPhone] = useState("");
  const [search, setSearch] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [sendError, setSendError] = useState("");
  const [now, setNow] = useState(0);
  const bottom = useRef<HTMLDivElement>(null);
  const scrollAfterSend = useRef(false);
  const adminQ = useQuery({ queryKey: ["whatsapp-admin"], queryFn: isAdmin });
  const contactsQ = useQuery({
    queryKey: ["whatsapp-dialog-contacts", contactLimit],
    queryFn: () => loadContacts(contactLimit),
    enabled: adminQ.data === true,
    refetchInterval: 15000,
  });
  useEffect(() => {
    const first = contactsQ.data?.[0];
    if (!phone && first) setPhone(first.phone);
  }, [contactsQ.data, phone]);
  const active = contactsQ.data?.find((c) => c.phone === phone) ?? contactsQ.data?.[0];
  const activePhone = active?.phone ?? "";
  const historyQ = useQuery({
    queryKey: ["whatsapp-dialog-history", activePhone, historyLimit],
    queryFn: () => loadHistory(activePhone, historyLimit),
    enabled: adminQ.data === true && !!activePhone,
    refetchInterval: 15000,
  });
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (historyQ.data && (historyLimit === 50 || scrollAfterSend.current)) {
      const element = bottom.current;
      if (element?.parentElement)
        element.parentElement.scrollTop = element.parentElement.scrollHeight;
      scrollAfterSend.current = false;
    }
  }, [historyQ.data, activePhone, historyLimit]);
  const contacts = useMemo(
    () =>
      (contactsQ.data ?? []).filter((c) =>
        `${c.name} ${c.phone}`
          .toLowerCase()
          .includes(search.trim().toLowerCase().replace(/^\+/, "")),
      ),
    [contactsQ.data, search],
  );
  const window = replyWindow(active?.last_inbound_at ?? null, now);
  const draft = drafts[activePhone] ?? "";
  const blocked = !window.open || active?.opted_out || busy;
  const statusLabel = (status: string) => {
    if (status === "sent") return s.sent;
    if (status === "delivered") return s.delivered;
    if (status === "read") return s.read;
    if (status === "failed") return s.failed;
    return s.accepted;
  };
  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["whatsapp-dialog-contacts"] }),
      qc.invalidateQueries({ queryKey: ["whatsapp-dialog-history"] }),
      qc.invalidateQueries({ queryKey: ["whatsapp-campaign"] }),
    ]);
  };
  const submit = async () => {
    if (blocked || !draft.trim() || !activePhone) return;
    const target = activePhone;
    setBusy(true);
    setSendError("");
    try {
      const result = await send({ data: { type: "text", to: target, text: draft } });
      if (!result.ok) {
        const code = "errorCode" in result ? result.errorCode : null;
        setSendError(`${result.error}${code ? ` (${code})` : ""}`);
      } else {
        setDrafts((prev) => ({ ...prev, [target]: "" }));
        scrollAfterSend.current = true;
      }
      await refresh();
    } catch (error) {
      setSendError(error instanceof Error ? error.message : s.error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      className="mx-4 max-w-5xl space-y-4 border-b border-border pb-8 md:mx-8"
      aria-label={s.title}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-2xl">{s.title}</h2>
        <Button
          variant="ghost"
          size="icon"
          title={s.refresh}
          aria-label={s.refresh}
          disabled={busy || contactsQ.isFetching}
          onClick={() => void refresh()}
        >
          <RefreshCw className="size-4" />
        </Button>
      </div>
      {adminQ.isPending ? (
        <div className="h-24 animate-pulse bg-muted" />
      ) : adminQ.error ? (
        <p role="alert" className="text-destructive">
          {s.loadError}
          <Button variant="link" onClick={() => void adminQ.refetch()}>
            {s.retry}
          </Button>
        </p>
      ) : !adminQ.data ? (
        <p className="text-muted-foreground">{s.admin}</p>
      ) : (
        <div className="grid min-w-0 gap-4 md:grid-cols-[220px_minmax(0,1fr)]">
          <div className="min-w-0 space-y-2">
            <Input
              aria-label={s.search}
              placeholder={s.search}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {contactsQ.isPending ? (
              <div className="h-24 animate-pulse bg-muted" />
            ) : contactsQ.error ? (
              <p role="alert" className="text-destructive">
                {s.loadError}
                <Button variant="link" onClick={() => void contactsQ.refetch()}>
                  {s.retry}
                </Button>
              </p>
            ) : (
              <>
                <div className="max-h-44 overflow-y-auto md:max-h-[440px]">
                  {contacts.length ? (
                    contacts.map((c) => (
                      <Button
                        key={c.phone}
                        variant={c.phone === activePhone ? "secondary" : "ghost"}
                        className="mb-1 h-auto w-full min-w-0 flex-col items-start px-3 py-3 text-left"
                        aria-pressed={c.phone === activePhone}
                        disabled={busy}
                        onClick={() => {
                          setPhone(c.phone);
                          setHistoryLimit(50);
                          setSendError("");
                        }}
                      >
                        <span className="w-full whitespace-normal break-words font-medium">
                          {c.name || `+${c.phone}`}
                        </span>
                        <span className="font-mono text-xs text-muted-foreground">+{c.phone}</span>
                      </Button>
                    ))
                  ) : (
                    <p className="py-4 text-muted-foreground">{s.empty}</p>
                  )}
                </div>
                {contactsQ.data?.length === contactLimit && (
                  <Button variant="ghost" onClick={() => setContactLimit((n) => n + 100)}>
                    {s.more}
                  </Button>
                )}
              </>
            )}
          </div>
          <div className="min-w-0">
            {!active ? (
              <p className="py-6 text-muted-foreground">{s.choose}</p>
            ) : (
              <>
                <div className="border-b border-border pb-3">
                  <h3 className="break-words font-medium">{active.name || `+${active.phone}`}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {active.opted_out
                      ? s.opted
                      : window.open
                        ? `${s.window} ${Math.floor(window.remaining / 3600000)} ${s.hours} ${Math.floor(window.remaining / 60000) % 60} ${s.minutes}`
                        : s.closed}
                  </p>
                </div>
                <div
                  className="h-[300px] space-y-3 overflow-y-auto overscroll-contain py-4 md:h-[380px]"
                  aria-label={`${s.title}: ${active.name || active.phone}`}
                >
                  {historyQ.isPending ? (
                    <div className="h-20 animate-pulse bg-muted" />
                  ) : historyQ.error ? (
                    <p role="alert" className="text-destructive">
                      {s.loadError}
                      <Button variant="link" onClick={() => void historyQ.refetch()}>
                        {s.retry}
                      </Button>
                    </p>
                  ) : (
                    <>
                      {historyQ.data?.hasOlder && (
                        <Button
                          variant="ghost"
                          className="w-full"
                          onClick={() => setHistoryLimit((n) => n + 50)}
                        >
                          {s.older}
                        </Button>
                      )}
                      {!historyQ.data?.messages.length && (
                        <p className="text-muted-foreground">{s.noMessages}</p>
                      )}
                      {historyQ.data?.messages.map((m) => (
                        <article
                          key={`${m.outgoing ? "out" : "in"}-${m.id}`}
                          className={`max-w-[90%] rounded-lg px-3 py-2 ${m.outgoing ? "ml-auto bg-secondary text-secondary-foreground" : "mr-auto bg-muted text-foreground"}`}
                        >
                          <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                            {m.text ||
                              (m.template
                                ? `${s.template}: ${m.template}`
                                : m.outgoing
                                  ? s.unknown
                                  : `[${m.type}]`)}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-x-2 text-[11px] text-muted-foreground">
                            <time dateTime={m.time}>
                              {new Date(m.time).toLocaleString(
                                locale === "ru" ? "ru-RU" : "en-GB",
                                {
                                  day: "2-digit",
                                  month: "2-digit",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                },
                              )}
                            </time>
                            {m.outgoing && <span>{statusLabel(m.status)}</span>}
                          </div>
                          {m.error && (
                            <p className="mt-1 break-words text-xs text-destructive">
                              {m.errorCode ? `${m.errorCode}: ` : ""}
                              {m.error}
                            </p>
                          )}
                          {m.wamid && (
                            <details className="mt-1 text-[10px] text-muted-foreground">
                              <summary className="cursor-pointer">{s.id}</summary>
                              <p className="break-all font-mono">{m.wamid}</p>
                            </details>
                          )}
                        </article>
                      ))}
                    </>
                  )}
                  <div ref={bottom} />
                </div>
                <form
                  className="space-y-2 border-t border-border pt-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void submit();
                  }}
                >
                  <label htmlFor="wa-reply" className="font-medium">
                    {s.reply}
                  </label>
                  <Textarea
                    id="wa-reply"
                    value={draft}
                    maxLength={4096}
                    disabled={!!blocked}
                    onChange={(e) => {
                      const value = e.target.value;
                      setDrafts((prev) => ({ ...prev, [activePhone]: value }));
                    }}
                    className="min-h-24 resize-y"
                  />
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-xs text-muted-foreground">
                      {draft.length}/4096
                    </span>
                    <Button type="submit" disabled={!!blocked || !draft.trim()}>
                      <span>{busy ? s.sending : s.send}</span>
                      {busy ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Send className="size-4" />
                      )}
                    </Button>
                  </div>
                  {sendError && (
                    <p role="alert" className="break-words text-destructive">
                      {sendError}
                    </p>
                  )}
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
