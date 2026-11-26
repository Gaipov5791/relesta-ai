import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Plus, Trash2, Upload, FileText } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PhotoGallery } from "@/components/pipeline/photo-gallery";
import { useBoard, useSignedUrls, photoUrl } from "@/components/pipeline/data";
import { resourceName } from "@/components/media-library";
import { sourceNotes } from "@/lib/media";
import { PortalCardPanel } from "@/components/portal-card-panel";
import { canPublish, readStorefront, writeStorefront, type RegistryStatus, type StorefrontMeta } from "@/lib/storefront";
import { flag, formatPrice } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/properties_/$id")({
  head: () => ({
    meta: [
      { title: "Проект — Relesta AI" },
      { name: "description", content: "Карточка проекта: юниты, медиа и условия." },
      { property: "og:title", content: "Проект — Relesta AI" },
      { property: "og:description", content: "Карточка проекта: юниты, медиа и условия." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProjectPage,
});

const STATUS = { free: ["Свободен", "Available"], reserved: ["Бронь", "Reserved"], sold: ["Продан", "Sold"], unconfirmed: ["Не подтверждён", "Unconfirmed"] } as const;
type UnitStatus = keyof typeof STATUS;
type Facts = { developer: string; city: string; completion: string; installment: string };

function ProjectPage() {
  const { id } = Route.useParams();
  const { locale } = useI18n();
  const ru = locale === "ru";
  const qc = useQueryClient();
  const { data, isLoading } = useBoard();
  const obj = data?.objects.find((o) => o.id === id);
  const units = useQuery({
    queryKey: ["units", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("units").select("*").eq("object_id", id).order("number");
      if (error) throw error;
      return data;
    },
  });
  const signed = useSignedUrls([...(obj?.photo_urls ?? []), ...(obj?.video_urls ?? []), ...(obj?.file_urls ?? [])]);
  const [edit, setEdit] = useState<Facts | null>(null);
  const [u, setU] = useState({ number: "", floor: "", kind: "1BR", area_m2: "", price: "", view: "" });
  const [busy, setBusy] = useState(false);
  const [unitSearch, setUnitSearch] = useState("");
  const [unitFilter, setUnitFilter] = useState("all");

  if (isLoading) return <div className="p-8 text-muted-foreground">…</div>;
  if (!obj) return <div className="p-8">{ru ? "Проект не найден." : "Project not found."} <Link to="/properties" className="text-primary">←</Link></div>;
  const f: Facts = edit ?? { developer: obj.developer, city: obj.city, completion: obj.completion, installment: obj.installment };
  const refresh = () => { qc.invalidateQueries({ queryKey: ["board"] }); qc.invalidateQueries({ queryKey: ["units", id] }); };

  const saveFacts = async () => {
    const { error } = await supabase.from("objects").update(f).eq("id", obj.id);
    if (error) { toast.error(error.message); return; }
    setEdit(null); refresh(); toast.success(ru ? "Сохранено" : "Saved");
  };
  const addUnit = async () => {
    const { error } = await supabase.from("units").insert({
      object_id: obj.id, number: u.number, kind: u.kind, view: u.view, currency: obj.currency,
      floor: u.floor ? Number(u.floor) : null, area_m2: u.area_m2 ? Number(u.area_m2) : null, price: Number(u.price) || 0,
    });
    if (error) { toast.error(error.message); return; }
    setU({ number: "", floor: "", kind: "1BR", area_m2: "", price: "", view: "" }); refresh();
  };
  const setStatus = async (uid: string, status: UnitStatus) => {
    const { error } = await supabase.from("units").update({ status }).eq("id", uid);
    if (error) toast.error(error.message); else refresh();
  };
  const removeUnit = async (uid: string) => {
    const { error } = await supabase.from("units").delete().eq("id", uid);
    if (error) toast.error(error.message); else refresh();
  };
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      const { data: current, error: readError } = await supabase.from("objects").select("*").eq("id", obj.id).single();
      if (readError || !current) throw readError ?? new Error(ru ? "Проект не найден" : "Project not found");
      const photos = [...current.photo_urls], videos = [...current.video_urls], documents = [...current.file_urls];
      let added = 0;
      for (const file of Array.from(files)) {
        const path = `${obj.id}/${crypto.randomUUID()}-${file.name.replace(/[^\w.\p{L}-]/gu, "_")}`;
        const { error } = await supabase.storage.from("object-files").upload(path, file);
        if (error) { toast.error(`${file.name}: ${error.message}`); continue; }
        (file.type.startsWith("video/") ? videos : file.type.startsWith("image/") ? photos : documents).push(path);
        added++;
      }
      const { error } = await supabase.from("objects").update({ photo_urls: photos, video_urls: videos, file_urls: documents, files_uploaded: current.files_uploaded + added, files_total: Math.max(current.files_total, current.files_uploaded + added) }).eq("id", obj.id);
      if (error) throw error;
      refresh();
      if (added) toast.success(ru ? `Загружено файлов: ${added}` : `Files uploaded: ${added}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : ru ? "Не удалось сохранить файлы" : "Could not save files");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-background px-4 py-8 text-[13px] md:px-8">
      <Button asChild variant="ghost" size="sm" className="mb-4 -ml-2">
        <Link to="/properties"><ArrowLeft />{ru ? "Все объекты" : "All properties"}</Link>
      </Button>
      <h1 className="break-words font-display text-3xl md:text-4xl">{flag(obj.country_code)} {obj.title}</h1>
      <p className="mt-1 text-muted-foreground">{[obj.city, obj.location].filter(Boolean).join(" · ")}</p>

      <div className="mt-6 grid gap-8 xl:grid-cols-[minmax(0,1.4fr)_minmax(260px,1fr)]">
        <section className="min-w-0">
          <PhotoGallery key={obj.photo_urls.length} paths={obj.photo_urls} signed={signed} title={obj.title} />
          {obj.video_urls.length > 0 && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {obj.video_urls.map((v) => photoUrl(v, signed) && <video key={v} src={photoUrl(v, signed)} controls playsInline preload="metadata" className="max-h-[480px] w-full rounded-xl bg-muted" />)}
            </div>
          )}
          <Button asChild variant="outline" className="mt-4"><label className={busy ? "pointer-events-none opacity-50" : "cursor-pointer"}>
            <Upload />{busy ? (ru ? "Загрузка…" : "Uploading…") : ru ? "Добавить файлы" : "Add files"}
            <input type="file" multiple accept="image/*,video/*,.pdf,.xlsx,.xls,.doc,.docx" className="hidden" disabled={busy} onChange={(e) => { void upload(e.target.files); e.target.value = ""; }} />
          </label></Button>
        </section>

        <section>
          <h2 className="mb-3 font-display text-2xl">{ru ? "Ключевые факты" : "Key facts"}</h2>
          <dl className="divide-y border-y">
            <div className="flex justify-between py-3"><dt className="text-muted-foreground">{ru ? "Цена от" : "Price from"}</dt><dd className="font-mono">{formatPrice(Number(obj.price), obj.currency, locale)}</dd></div>
            <div className="py-3"><div className="flex justify-between"><dt className="text-muted-foreground">ROI</dt><dd className="font-mono text-primary">{obj.yield_pct == null ? "—" : `${obj.yield_pct}%`}</dd></div><p className="mt-1 text-[11px] text-muted-foreground">{ru ? "Только внутри команды. На лендинг и в текст поста не выходит." : "Team only. It is not shown on the public page or in generated posts."}</p></div>
            {(["developer", "city", "completion", "installment"] as const).map((k) => (
              <div key={k} className="grid gap-1 py-3">
                <dt className="text-muted-foreground">{{ developer: ru ? "Девелопер" : "Developer", city: ru ? "Город" : "City", completion: ru ? "Срок сдачи" : "Completion", installment: ru ? "Рассрочка" : "Installment" }[k]}</dt>
                <Input value={f[k] ?? ""} onChange={(e) => setEdit({ ...f, [k]: e.target.value })} />
              </div>
            ))}
          </dl>
          {edit && <Button className="mt-3" onClick={saveFacts}>{ru ? "Сохранить" : "Save"}</Button>}
          <StorefrontFields key={obj.source_notes} obj={obj} ru={ru} onSaved={refresh} />
          <PortalCardPanel object={obj} locale={ru ? "ru" : "en"} />
        </section>
      </div>

      {(obj.file_urls.length > 0 || sourceNotes(obj.source_notes, locale).trim()) && <section className="mt-8 border-y py-5">
        <h2 className="font-display text-2xl">{ru ? "Исходные материалы" : "Source materials"}</h2>
        {sourceNotes(obj.source_notes, locale).trim() && <p className="mt-3 max-w-3xl whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{sourceNotes(obj.source_notes, locale)}</p>}
        <div className="mt-4 flex flex-wrap gap-2">{obj.file_urls.map((p) => {
          const src = photoUrl(p, signed);
          return src ? <Button key={p} variant="outline" asChild className="h-auto max-w-full justify-start whitespace-normal py-2 text-left text-xs"><a href={src} target="_blank" rel="noreferrer"><FileText className="shrink-0" /><span className="break-words">{resourceName(p)}</span></a></Button> : <span key={p} className="text-xs text-muted-foreground">{resourceName(p)} · …</span>;
        })}</div>
      </section>}

      <section className="mt-10">
        <h2 className="mb-3 font-display text-2xl">{ru ? "Юниты" : "Units"} <span className="font-mono text-sm text-muted-foreground">{units.data?.length ?? 0}</span></h2>
        <div className="mb-4 flex flex-wrap gap-3"><Input className="max-w-xs" aria-label={ru ? "Поиск юнитов" : "Search units"} placeholder={ru ? "Номер или тип юнита" : "Unit number or type"} value={unitSearch} onChange={(e) => setUnitSearch(e.target.value)} /><select aria-label={ru ? "Фильтр статусов" : "Filter statuses"} className="h-9 rounded-md border bg-background px-2" value={unitFilter} onChange={(e) => setUnitFilter(e.target.value)}><option value="all">{ru ? "Все статусы" : "All statuses"}</option>{(Object.keys(STATUS) as UnitStatus[]).map((s) => <option key={s} value={s}>{STATUS[s][ru ? 0 : 1]}</option>)}</select></div>
        {units.isError && <Button variant="outline" onClick={() => units.refetch()}>{ru ? "Повторить загрузку юнитов" : "Retry loading units"}</Button>}
        <div className="overflow-x-auto border-y">
          <table className="w-full min-w-[640px] text-left">
            <thead className="text-[11px] text-muted-foreground">
              <tr>{(ru ? ["№", "Этаж", "Тип", "м²", "Цена", "Вид", "Статус", ""] : ["#", "Floor", "Type", "m²", "Price", "View", "Status", ""]).map((h, i) => <th key={i} className="py-2 pr-3 font-normal">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y">
              {units.data?.filter((x) => (unitFilter === "all" || x.status === unitFilter) && `${x.number} ${x.kind}`.toLowerCase().includes(unitSearch.toLowerCase())).map((x) => (
                <tr key={x.id}>
                  <td className="py-2 pr-3 font-mono">{x.number}</td><td className="pr-3">{x.floor ?? "—"}</td><td className="pr-3">{x.kind}</td>
                  <td className="pr-3">{x.area_m2 ?? "—"}</td><td className="pr-3 font-mono">{Number(x.price) > 0 ? formatPrice(Number(x.price), x.currency, locale) : "—"}</td><td className="pr-3">{x.view}</td>
                  <td className="pr-3">
                    <select aria-label="status" value={x.status} onChange={(e) => setStatus(x.id, e.target.value as UnitStatus)} className="rounded border bg-background px-1 py-1">
                      {(Object.keys(STATUS) as UnitStatus[]).map((s) => <option key={s} value={s}>{STATUS[s][ru ? 0 : 1]}</option>)}
                    </select>
                  </td>
                  <td><Button size="icon" variant="ghost" aria-label={ru ? "Удалить" : "Delete"} onClick={() => removeUnit(x.id)}><Trash2 /></Button></td>
                </tr>
              ))}
              <tr>
                <td className="py-2 pr-2"><Input value={u.number} onChange={(e) => setU({ ...u, number: e.target.value })} placeholder="A-1204" /></td>
                <td className="pr-2"><Input type="number" value={u.floor} onChange={(e) => setU({ ...u, floor: e.target.value })} /></td>
                <td className="pr-2">
                  <select value={u.kind} onChange={(e) => setU({ ...u, kind: e.target.value })} className="h-9 rounded border bg-background px-1">
                    {["Studio", "1BR", "2BR", "3BR", "Villa"].map((k) => <option key={k}>{k}</option>)}
                  </select>
                </td>
                <td className="pr-2"><Input type="number" value={u.area_m2} onChange={(e) => setU({ ...u, area_m2: e.target.value })} /></td>
                <td className="pr-2"><Input type="number" value={u.price} onChange={(e) => setU({ ...u, price: e.target.value })} /></td>
                <td className="pr-2"><Input value={u.view} onChange={(e) => setU({ ...u, view: e.target.value })} placeholder={ru ? "море" : "sea"} /></td>
                <td colSpan={2}><Button size="sm" disabled={!u.number} onClick={addUnit}><Plus />{ru ? "Юнит" : "Unit"}</Button></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function StorefrontFields({ obj, ru, onSaved }: { obj: { id: string; country_code: string; price: number; source_notes: string }; ru: boolean; onSaved: () => void }) {
  const [meta, setMeta] = useState<StorefrontMeta>(readStorefront(obj.source_notes));
  const visible = canPublish(meta, Number(obj.price), obj.country_code);
  const save = async () => {
    const { error } = await supabase.from("objects").update({ source_notes: writeStorefront(obj.source_notes, meta) }).eq("id", obj.id);
    if (error) { toast.error(error.message); return; }
    toast.success(ru ? "Витрина сохранена" : "Storefront saved");
    onSaved();
  };
  return (
    <div className="mt-8 border-t pt-5">
      <h2 className="font-display text-2xl">{ru ? "Витрина" : "Public page"}</h2>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
        {ru
          ? "На сайт попадают только Грузия и Занзибар, с датой прайса и статусом «проверен» или «риск». Таиланд остаётся внутри."
          : "Only Georgia and Zanzibar with a price date and a check status are public. Thailand stays internal."}
      </p>
      <label className="mt-4 grid gap-1 text-xs text-muted-foreground">
        {ru ? "Дата прайса" : "Price list date"}
        <Input type="date" value={meta.priceAsOf ?? ""} onChange={(e) => setMeta({ ...meta, priceAsOf: e.target.value || null })} />
      </label>
      <label className="mt-3 grid gap-1 text-xs text-muted-foreground">
        {ru ? "Проверка реестра" : "Registry check"}
        <select className="h-9 rounded-md border bg-background px-2 text-sm text-foreground" value={meta.registry} onChange={(e) => setMeta({ ...meta, registry: e.target.value as RegistryStatus })}>
          <option value="unchecked">{ru ? "Не проверен" : "Unchecked"}</option>
          <option value="risk">{ru ? "Риск" : "Risk"}</option>
          <option value="verified">{ru ? "Проверен по реестру" : "Checked in the registry"}</option>
        </select>
      </label>
      <label className="mt-3 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={meta.listed} onChange={(e) => setMeta({ ...meta, listed: e.target.checked })} />
        {ru ? "Показывать на лендинге" : "Show on the landing page"}
      </label>
      <label className="mt-3 flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={meta.photoConsent} onChange={(e) => setMeta({ ...meta, photoConsent: e.target.checked })} />
        <span>{ru ? "Есть письменное согласие застройщика на фото и рендеры" : "The developer gave written consent for photos and renders"}</span>
      </label>
      <p className="mt-1 text-xs text-muted-foreground">
        {ru
          ? "Без этой отметки фото не попадает на лендинг и в карточку портала."
          : "Without this mark, photos stay off the landing page and the portal card."}
      </p>
      <p className="mt-2 text-xs text-muted-foreground">{visible ? (ru ? "С этими полями объект выйдет на лендинг." : "These fields publish the project.") : (ru ? "Сейчас объект на лендинг не выйдет." : "This project stays off the landing page.")}</p>
      <Button className="mt-3" onClick={save}>{ru ? "Сохранить витрину" : "Save public fields"}</Button>
    </div>
  );
}
