import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PhotoGallery } from "@/components/pipeline/photo-gallery";
import { useBoard, useSignedUrls } from "@/components/pipeline/data";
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

const STATUS = { free: ["Свободен", "Available"], reserved: ["Бронь", "Reserved"], sold: ["Продан", "Sold"] } as const;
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
  const signed = useSignedUrls([...(obj?.photo_urls ?? []), ...(obj?.video_urls ?? [])]);
  const [edit, setEdit] = useState<Facts | null>(null);
  const [u, setU] = useState({ number: "", floor: "", kind: "1BR", area_m2: "", price: "", view: "" });
  const [busy, setBusy] = useState(false);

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
    const photos = [...obj.photo_urls], videos = [...obj.video_urls];
    for (const file of Array.from(files)) {
      const path = `${obj.id}/${Date.now()}-${file.name.replace(/[^\w.-]/g, "_")}`;
      const { error } = await supabase.storage.from("object-files").upload(path, file);
      if (error) { toast.error(error.message); continue; }
      (file.type.startsWith("video/") ? videos : photos).push(path);
    }
    await supabase.from("objects").update({ photo_urls: photos, video_urls: videos }).eq("id", obj.id);
    setBusy(false); refresh();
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
              {obj.video_urls.map((v) => signed[v] && <video key={v} src={signed[v]} controls className="w-full rounded-xl bg-muted" />)}
            </div>
          )}
          <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-xs">
            <Upload className="size-4" />
            {busy ? (ru ? "Загрузка…" : "Uploading…") : ru ? "Добавить фото / видео" : "Add photos / videos"}
            <input type="file" multiple accept="image/*,video/*" className="hidden" disabled={busy} onChange={(e) => upload(e.target.files)} />
          </label>
        </section>

        <section>
          <h2 className="mb-3 font-display text-2xl">{ru ? "Ключевые факты" : "Key facts"}</h2>
          <dl className="divide-y border-y">
            <div className="flex justify-between py-3"><dt className="text-muted-foreground">{ru ? "Цена от" : "Price from"}</dt><dd className="font-mono">{formatPrice(Number(obj.price), obj.currency, locale)}</dd></div>
            <div className="flex justify-between py-3"><dt className="text-muted-foreground">ROI</dt><dd className="font-mono text-primary">{obj.yield_pct ?? "—"}%</dd></div>
            {(["developer", "city", "completion", "installment"] as const).map((k) => (
              <div key={k} className="grid gap-1 py-3">
                <dt className="text-muted-foreground">{{ developer: ru ? "Девелопер" : "Developer", city: ru ? "Город" : "City", completion: ru ? "Срок сдачи" : "Completion", installment: ru ? "Рассрочка" : "Installment" }[k]}</dt>
                <Input value={f[k] ?? ""} onChange={(e) => setEdit({ ...f, [k]: e.target.value })} />
              </div>
            ))}
          </dl>
          {edit && <Button className="mt-3" onClick={saveFacts}>{ru ? "Сохранить" : "Save"}</Button>}
        </section>
      </div>

      <section className="mt-10">
        <h2 className="mb-3 font-display text-2xl">{ru ? "Юниты" : "Units"} <span className="font-mono text-sm text-muted-foreground">{units.data?.length ?? 0}</span></h2>
        <div className="overflow-x-auto border-y">
          <table className="w-full min-w-[640px] text-left">
            <thead className="text-[11px] text-muted-foreground">
              <tr>{(ru ? ["№", "Этаж", "Тип", "м²", "Цена", "Вид", "Статус", ""] : ["#", "Floor", "Type", "m²", "Price", "View", "Status", ""]).map((h, i) => <th key={i} className="py-2 pr-3 font-normal">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y">
              {units.data?.map((x) => (
                <tr key={x.id}>
                  <td className="py-2 pr-3 font-mono">{x.number}</td><td className="pr-3">{x.floor ?? "—"}</td><td className="pr-3">{x.kind}</td>
                  <td className="pr-3">{x.area_m2 ?? "—"}</td><td className="pr-3 font-mono">{formatPrice(Number(x.price), x.currency, locale)}</td><td className="pr-3">{x.view}</td>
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
