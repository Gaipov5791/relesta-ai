import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useI18n, type DictKey } from "@/lib/i18n";
import { deepLink, flag, formatPrice } from "@/lib/format";
import { generatePosts, publishNow } from "@/lib/posts.functions";
import { Chip } from "./parts";
import { photoUrl, type Channel, type LeadRow, type ObjectRow, type PostRow, type PostType } from "./data";
import { PhotoGallery } from "./photo-gallery";

const refresh = (qc: ReturnType<typeof useQueryClient>) => qc.invalidateQueries({ queryKey: ["board"] });
const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/* ---------- Create property ---------- */
export function CreateObjectDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { t } = useI18n();
  const qc = useQueryClient();
  const [f, setF] = useState({ title: "", country_code: "GE", location: "", currency: "USD", price: "", yield_pct: "", source_notes: "" });
  const [photos, setPhotos] = useState<File[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const submit = async () => {
    if (!f.title.trim() || !f.price) { toast.error(`${t("objName")} / ${t("price")}`); return; }
    setBusy(true);
    try {
      const total = photos.length + files.length;
      const { data: obj, error } = await supabase
        .from("objects")
        .insert({
          title: f.title.trim(),
          country_code: f.country_code,
          location: f.location.trim(),
          currency: f.currency,
          price: Number(f.price),
          yield_pct: f.yield_pct ? Number(f.yield_pct) : null,
          source_notes: f.source_notes,
          status: total > 0 ? "uploading" : "new",
          files_total: total,
        })
        .select()
        .single();
      if (error || !obj) throw error;
      onOpenChange(false);
      toast.success(t("created"));
      refresh(qc);
      setF({ title: "", country_code: "GE", location: "", currency: "USD", price: "", yield_pct: "", source_notes: "" });
      // Upload in the background; the card shows progress.
      const photoPaths: string[] = [];
      const filePaths: string[] = [];
      let done = 0;
      const upload = async (file: File, bucketList: string[]) => {
        const path = `${obj.id}/${Date.now()}-${file.name.replace(/[^\w.\-а-яА-Я]/g, "_")}`;
        const { error: upErr } = await supabase.storage.from("object-files").upload(path, file);
        if (upErr) throw upErr;
        bucketList.push(path);
        done++;
        await supabase.from("objects").update({ files_uploaded: done }).eq("id", obj.id);
        refresh(qc);
      };
      try {
        for (const p of photos) await upload(p, photoPaths);
        for (const p of files) await upload(p, filePaths);
        if (total > 0) {
          await supabase.from("objects").update({ status: "new", photo_urls: photoPaths, file_urls: filePaths }).eq("id", obj.id);
        }
      } catch (e) {
        toast.error(`${t("error")}: ${errMsg(e)}`);
        await supabase.from("objects").update({ status: "new", photo_urls: photoPaths, file_urls: filePaths }).eq("id", obj.id);
      }
      setPhotos([]);
      setFiles([]);
      refresh(qc);
    } catch (e) {
      toast.error(`${t("error")}: ${errMsg(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88dvh] max-w-lg touch-pan-y overflow-y-auto overscroll-contain">
        <DialogHeader>
          <DialogTitle>{t("createObject").replace("+ ", "")}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 text-[13px]">
          <Field label={t("objName")}>
            <Input value={f.title} onChange={set("title")} placeholder="Батуми, 2-комн., вид на море" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("country")}>
              <Select value={f.country_code} onValueChange={(v) => setF({ ...f, country_code: v, currency: v === "TH" ? "THB" : "USD" })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="GE">🇬🇪 {t("georgia")}</SelectItem>
                  <SelectItem value="TZ">🇹🇿 {t("zanzibar")}</SelectItem>
                  <SelectItem value="TH">🇹🇭 {t("thailand")}</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label={t("location")}>
              <Input value={f.location} onChange={set("location")} placeholder="Батуми, Новый бульвар" />
            </Field>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Field label={t("price")}>
              <Input type="number" min={0} value={f.price} onChange={set("price")} placeholder="184000" />
            </Field>
            <Field label={t("currency")}>
              <Select value={f.currency} onValueChange={(v) => setF({ ...f, currency: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["USD", "EUR", "GEL", "THB"].map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label={t("yield")}>
              <Input type="number" step="0.1" value={f.yield_pct} onChange={set("yield_pct")} placeholder="8.5" />
            </Field>
          </div>
          <Field label={t("notes")}>
            <Textarea rows={3} value={f.source_notes} onChange={set("source_notes")} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={`${t("photosField")} (${photos.length})`}>
              <Input type="file" accept="image/*" multiple onChange={(e) => setPhotos(Array.from(e.target.files ?? []))} />
            </Field>
            <Field label={`${t("filesField")} (${files.length})`}>
              <Input type="file" multiple onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
            </Field>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{t("cancel")}</Button>
          <Button onClick={submit} disabled={busy}>{busy && <Loader2 className="animate-spin" />}{t("create")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label className="text-[12px] text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

/* ---------- Property detail ---------- */
export function ObjectDialog({
  obj,
  signed,
  onClose,
  onGenerate,
}: {
  obj: ObjectRow | null;
  signed: Record<string, string>;
  onClose: () => void;
  onGenerate: (o: ObjectRow) => void;
}) {
  const { t, locale } = useI18n();
  const qc = useQueryClient();
  if (!obj) return null;
  const photos = obj.photo_urls.map((p) => photoUrl(p, signed)).filter(Boolean) as string[];
  const archive = async () => {
    const { error } = await supabase.from("objects").update({ status: "archived" }).eq("id", obj.id);
    if (error) { toast.error(t("error")); return; }
    refresh(qc);
    onClose();
  };
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[88dvh] max-w-lg touch-pan-y overflow-y-auto overscroll-contain">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">{flag(obj.country_code)} {obj.title}</DialogTitle>
          <DialogDescription>{obj.location}</DialogDescription>
        </DialogHeader>
        <PhotoGallery key={obj.id} paths={obj.photo_urls} signed={signed} title={obj.title} />
        <div className="grid grid-cols-2 gap-3 text-[13px]">
          <div><div className="text-[11px] text-muted-foreground">{t("price")}</div><div className="font-semibold">{formatPrice(Number(obj.price), obj.currency, locale)}</div></div>
          <div><div className="text-[11px] text-muted-foreground">ROI</div><div className="font-mono font-semibold">{obj.yield_pct ?? "—"}%</div></div>
        </div>
        {obj.source_notes && <p className="whitespace-pre-wrap rounded-lg bg-muted p-3 text-[12.5px]">{obj.source_notes}</p>}
        <div className="flex flex-wrap gap-1">
          {photos.length > 0 && <Chip>{obj.photo_urls.length} {t("photos")}</Chip>}
          {obj.file_urls.map((f) => <Chip key={f}>{f.split("/").pop()}</Chip>)}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={archive}>{t("archive")}</Button>
          <Button onClick={() => onGenerate(obj)} disabled={obj.status === "uploading"}>{t("genFromObject")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- Generate batch ---------- */
export function GenerateDialog({
  type,
  objectId,
  objects,
  onClose,
  onRunning,
}: {
  type: PostType | null;
  objectId: string | null;
  objects: ObjectRow[];
  onClose: () => void;
  onRunning: (t: PostType | null) => void;
}) {
  const { t } = useI18n();
  const qc = useQueryClient();
  const gen = useServerFn(generatePosts);
  const [ty, setTy] = useState<PostType>("tips");
  const [obj, setObj] = useState<string>("none");
  const [count, setCount] = useState("2");
  useEffect(() => {
    if (type) setTy(type);
    setObj(objectId ?? (type === "listing" ? objects[0]?.id ?? "none" : "none"));
  }, [type, objectId, objects]);
  if (!type) return null;

  const run = async () => {
    onClose();
    onRunning(ty);
    try {
      const r = await gen({ data: { type: ty, objectId: obj === "none" ? null : obj, count: Number(count) } });
      toast.success(`${t("genDone")}: ${r.created.map((n) => `#P-${n}`).join(", ")}`);
    } catch (e) {
      toast.error(`${t("error")}: ${errMsg(e)}`);
    } finally {
      onRunning(null);
      refresh(qc);
    }
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("cGen")}</DialogTitle>
          <DialogDescription>{t("genHint")}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="flex gap-1 rounded-lg border bg-background p-0.5 text-[12px]">
            {(["tips", "market", "listing"] as PostType[]).map((x) => (
              <button key={x} onClick={() => setTy(x)} className={`flex-1 rounded-md px-3 py-1.5 ${ty === x ? "bg-card font-medium shadow-sm" : "text-muted-foreground"}`}>
                {t(x)}
              </button>
            ))}
          </div>
          <Field label={t("genFor")}>
            <Select value={obj} onValueChange={setObj}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t("genGeneral")}</SelectItem>
                {objects.map((o) => (
                  <SelectItem key={o.id} value={o.id}>{flag(o.country_code)} {o.title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label={t("genCount")}>
            <Select value={count} onValueChange={setCount}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {["1", "2", "3"].map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t("cancel")}</Button>
          <Button onClick={run}>{t("generate")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- Post review / edit ---------- */
function nextFreeSlot(posts: PostRow[], channelId: string | null) {
  const taken = new Set(posts.filter((p) => p.channel_id === channelId && p.scheduled_at).map((p) => new Date(p.scheduled_at!).getTime()));
  const base = new Date();
  for (let d = 0; d < 14; d++) {
    for (const h of [12, 14, 16, 18, 20]) {
      const s = new Date(base);
      s.setDate(base.getDate() + d);
      s.setHours(h, 0, 0, 0);
      if (s.getTime() > Date.now() + 10 * 60_000 && !taken.has(s.getTime())) return s;
    }
  }
  return new Date(Date.now() + 3600_000);
}
const toLocalInput = (d: Date) => {
  const off = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
};

export function PostDialog({ post, posts, channels, signed, onClose }: { post: PostRow | null; posts: PostRow[]; channels: Channel[]; signed: Record<string, string>; onClose: () => void }) {
  const { t } = useI18n();
  const qc = useQueryClient();
  const publish = useServerFn(publishNow);
  const [drafts, setDrafts] = useState<Record<string, { title: string; body: string }>>({});
  const [disclaimer, setDisclaimer] = useState("");
  const [channelId, setChannelId] = useState<string>("");
  const [slot, setSlot] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!post) return;
    const d: Record<string, { title: string; body: string }> = {};
    for (const l of ["ru", "en"]) {
      const tr = post.post_translations.find((x) => x.locale === l);
      d[l] = { title: tr?.title ?? "", body: tr?.body ?? "" };
    }
    setDrafts(d);
    setDisclaimer(post.disclaimer);
    setChannelId(post.channel_id ?? channels[0]?.id ?? "");
    setSlot(toLocalInput(post.scheduled_at ? new Date(post.scheduled_at) : nextFreeSlot(posts, post.channel_id)));
  }, [post, channels, posts]);

  if (!post) return null;
  const isReview = post.status === "review";
  const isScheduled = post.status === "scheduled";
  const isPublished = post.status === "published";

  const changed = () =>
    disclaimer !== post.disclaimer ||
    Object.entries(drafts).some(([l, d]) => {
      const tr = post.post_translations.find((x) => x.locale === l);
      return (tr?.title ?? "") !== d.title || (tr?.body ?? "") !== d.body;
    });

  const saveTexts = async () => {
    if (!changed()) return;
    for (const [l, d] of Object.entries(drafts)) {
      if (!d.body.trim() && !post.post_translations.find((x) => x.locale === l)) continue;
      const { error } = await supabase.from("post_translations").upsert({ post_id: post.id, locale: l, title: d.title, body: d.body }, { onConflict: "post_id,locale" });
      if (error) throw error;
    }
    const { error } = await supabase.from("posts").update({ disclaimer, edit_count: post.edit_count + 1 }).eq("id", post.id);
    if (error) throw error;
  };

  const act = async (name: string, fn: () => Promise<void>) => {
    setBusy(name);
    try {
      await fn();
      await refresh(qc);
      onClose();
    } catch (e) {
      toast.error(`${t("error")}: ${errMsg(e)}`);
    } finally {
      setBusy(null);
    }
  };

  const approve = () =>
    act("approve", async () => {
      await saveTexts();
      const { data: { user } } = await supabase.auth.getUser();
      await supabase.from("post_translations").update({ review_status: "approved", reviewed_by: user?.id ?? null, reviewed_at: new Date().toISOString() }).eq("post_id", post.id);
      const { error } = await supabase.from("posts").update({ status: "scheduled", channel_id: channelId, scheduled_at: new Date(slot).toISOString() }).eq("id", post.id);
      if (error) throw error;
    });

  const doPublish = () =>
    act("publish", async () => {
      await saveTexts();
      const r = await publish({ data: { postId: post.id } });
      if (!r.ok) throw new Error(r.reason === "not_connected" ? "Telegram ещё не подключён / Telegram is not connected yet" : r.message || "publish failed");
    });

  const link = deepLink(post.number, channels.find((c) => c.id === channelId)?.locale ?? "ru");

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[88dvh] max-w-xl touch-pan-y overflow-y-auto overscroll-contain">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-mono text-[14px]">
            #P-{post.number}
            <Chip tone={isReview ? "wait" : isPublished ? "ok" : "lead"}>{post.status}</Chip>
            <span className="font-sans text-[12px] font-normal text-muted-foreground">{t(post.type as DictKey)} · {post.edit_count} {t("edits")}</span>
          </DialogTitle>
        </DialogHeader>
        <PhotoGallery key={post.id} paths={post.objects?.photo_urls ?? []} signed={signed} title={post.objects?.title ?? `#P-${post.number}`} />
        <Tabs defaultValue={post.post_translations.some((x) => x.locale === "ru") ? "ru" : "en"}>
          <TabsList className="font-mono">
            <TabsTrigger value="ru">RU</TabsTrigger>
            <TabsTrigger value="en">EN</TabsTrigger>
          </TabsList>
          {(["ru", "en"] as const).map((l) => (
            <TabsContent key={l} value={l} className="grid gap-3">
              <Field label={t("headline")}>
                <Input disabled={isPublished} value={drafts[l]?.title ?? ""} onChange={(e) => setDrafts({ ...drafts, [l]: { ...drafts[l]!, title: e.target.value } })} />
              </Field>
              <Field label={t("body")}>
                <Textarea disabled={isPublished} rows={8} value={drafts[l]?.body ?? ""} onChange={(e) => setDrafts({ ...drafts, [l]: { ...drafts[l]!, body: e.target.value } })} />
              </Field>
            </TabsContent>
          ))}
        </Tabs>
        <Field label={t("disclaimer")}>
          <Textarea disabled={isPublished} rows={2} value={disclaimer} onChange={(e) => setDisclaimer(e.target.value)} />
        </Field>
        {!isPublished && (
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("channel")}>
              <Select value={channelId} onValueChange={(v) => { setChannelId(v); setSlot(toLocalInput(nextFreeSlot(posts, v))); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {channels.map((c) => <SelectItem key={c.id} value={c.id}>{c.name} · {c.locale.toUpperCase()}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label={t("slot")}>
              <Input type="datetime-local" value={slot} onChange={(e) => setSlot(e.target.value)} />
            </Field>
          </div>
        )}
        <div className="rounded-lg bg-muted px-3 py-2">
          <div className="text-[11px] text-muted-foreground">{t("deepLink")}</div>
          <div className="break-all font-mono text-[11.5px]">{link}</div>
        </div>
        <DialogFooter className="flex-wrap gap-2">
          {isReview && (
            <>
              <Button variant="outline" disabled={!!busy} onClick={() => act("reject", async () => { const { error } = await supabase.from("posts").update({ status: "rejected" }).eq("id", post.id); if (error) throw error; })}>{t("reject")}</Button>
              <Button variant="outline" disabled={!!busy} onClick={() => act("save", async () => { await saveTexts(); toast.success(t("saved")); })}>{t("save")}</Button>
              <Button disabled={!!busy || !slot || !channelId} onClick={approve}>{busy === "approve" && <Loader2 className="animate-spin" />}{t("approve")}</Button>
            </>
          )}
          {isScheduled && (
            <>
              <Button variant="outline" disabled={!!busy} onClick={() => act("back", async () => { const { error } = await supabase.from("posts").update({ status: "review", scheduled_at: null, review_started_at: new Date().toISOString() }).eq("id", post.id); if (error) throw error; })}>{t("unschedule")}</Button>
              <Button variant="outline" disabled={!!busy} onClick={() => act("save", async () => { await saveTexts(); const { error } = await supabase.from("posts").update({ channel_id: channelId, scheduled_at: new Date(slot).toISOString() }).eq("id", post.id); if (error) throw error; })}>{t("save")}</Button>
              <Button disabled={!!busy} onClick={doPublish}>{busy === "publish" && <Loader2 className="animate-spin" />}{t("publishNow")}</Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- Lead detail ---------- */
const LEAD_STATUSES = ["new", "contacted", "qualified", "won", "lost"] as const;

export function LeadDialog({ lead, onClose }: { lead: LeadRow | null; onClose: () => void }) {
  const { t, locale } = useI18n();
  const qc = useQueryClient();
  const [status, setStatus] = useState("new");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (lead) {
      setStatus(lead.status);
      setNotes(lead.notes);
    }
  }, [lead]);
  if (!lead) return null;
  const fmt = (d: string) => new Date(d).toLocaleString(locale === "ru" ? "ru-RU" : "en-GB", { dateStyle: "medium", timeStyle: "short" });
  const save = async () => {
    setBusy(true);
    const { error } = await supabase.from("leads").update({ status, notes }).eq("id", lead.id);
    setBusy(false);
    if (error) { toast.error(t("error")); return; }
    toast.success(t("saved"));
    refresh(qc);
    onClose();
  };
  const row = (k: DictKey, v: React.ReactNode) => (
    <div className="flex justify-between gap-4 border-b py-2 text-[13px] last:border-0">
      <span className="text-muted-foreground">{t(k)}</span>
      <span className="min-w-0 break-words text-right">{v}</span>
    </div>
  );
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[88dvh] max-w-md touch-pan-y overflow-y-auto overscroll-contain">
        <DialogHeader>
          <DialogTitle>{lead.name}</DialogTitle>
          <DialogDescription>{t("received")}: {fmt(lead.created_at)}</DialogDescription>
        </DialogHeader>
        <div>
          {row("phone", lead.phone ? <a className="font-mono text-lead" href={`tel:${lead.phone}`}>{lead.phone}</a> : <span className="text-muted-foreground">{t("noPhone")}</span>)}
          {row("sourcePost", lead.posts ? <Chip tone="lead">#P-{lead.posts.number}</Chip> : "—")}
          {row("channel", lead.channels?.name ?? "—")}
          {row("lang", <span className="font-mono">{(lead.source_locale ?? "—").toUpperCase()}</span>)}
          {row("cta", lead.source_cta ? `«${lead.source_cta}»` : "—")}
          {row("genFor", lead.objects ? `${flag(lead.objects.country_code)} ${lead.objects.title}` : "—")}
          {row("consent", lead.consent_at ? fmt(lead.consent_at) : "—")}
        </div>
        <Field label={t("status")}>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {LEAD_STATUSES.map((s) => <SelectItem key={s} value={s}>{t(`st_${s}` as DictKey)}</SelectItem>)}
            </SelectContent>
          </Select>
        </Field>
        <Field label={t("notes")}>
          <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t("cancel")}</Button>
          <Button onClick={save} disabled={busy}>{t("save")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
