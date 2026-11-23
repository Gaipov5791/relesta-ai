import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { FileText, Link2, Search, ArrowUpRight, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { photoUrl, useSignedUrls, type CountryFilter, type ObjectRow } from "@/components/pipeline/data";
import { supabase } from "@/integrations/supabase/client";
import { importedMedia } from "@/lib/imported-media";
import { useI18n } from "@/lib/i18n";
import { flag } from "@/lib/format";
import { videoFormat } from "@/lib/media";

type Kind = "photo" | "video" | "document";
type Format = "all" | "portrait" | "landscape";
type Item = { path: string; name: string; region: string; kind: Kind; object?: ObjectRow };
const importedByPath = new Map<string, (typeof importedMedia)[number]>(importedMedia.map((i) => [i.path, i]));
export function resourceName(path: string) {
  return importedByPath.get(path)?.name ?? path.split("/").pop()?.replace(/^\d+-/, "") ?? path;
}

export function MediaLibrary({ objects, country = "all" }: { objects: ObjectRow[]; country?: CountryFilter }) {
  const { locale } = useI18n();
  const ru = locale === "ru";
  const qc = useQueryClient();
  const [kind, setKind] = useState<Kind>("photo");
  const [format, setFormat] = useState<Format>("all");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Item | null>(null);
  const [projectId, setProjectId] = useState("");
  const [busy, setBusy] = useState(false);
  const [formats, setFormats] = useState<Record<string, Format>>({});
  const items = useMemo(() => {
    const map = new Map<string, Item>();
    for (const o of objects) {
      for (const [k, paths] of [["photo", o.photo_urls], ["video", o.video_urls], ["document", o.file_urls]] as const) {
        for (const path of paths) map.set(path, { path, name: resourceName(path), region: o.country_code, kind: k, object: o });
      }
    }
    for (const i of importedMedia) {
      if (!map.has(i.path) && (country === "all" || country === i.region)) map.set(i.path, i);
    }
    return [...map.values()];
  }, [objects, country]);
  const signed = useSignedUrls(items.map((i) => i.path));
  const formatFor = (i: Item) => {
    const known = importedByPath.get(i.path);
    return formats[i.path] ?? (known && "format" in known ? known.format : "all");
  };
  const list = items.filter((i) => i.kind === kind && `${i.name} ${i.object?.title ?? ""}`.toLowerCase().includes(q.toLowerCase()) && (kind !== "video" || format === "all" || formatFor(i) === format || formatFor(i) === "all"));
  const open = (i: Item) => { setSelected(i); setProjectId(""); };
  const assign = async () => {
    const object = objects.find((o) => o.id === projectId);
    if (!selected || !object) return;
    setBusy(true);
    const field = selected.kind === "photo" ? "photo_urls" : selected.kind === "video" ? "video_urls" : "file_urls";
    // Read the current array so another teammate's uploads are not overwritten.
    const { data, error: readError } = await supabase.from("objects").select("*").eq("id", object.id).single();
    if (readError || !data) { toast.error(readError?.message ?? (ru ? "Проект не найден" : "Project not found")); setBusy(false); return; }
    const paths = [...new Set([...data[field], selected.path])];
    const update = field === "photo_urls" ? { photo_urls: paths } : field === "video_urls" ? { video_urls: paths } : { file_urls: paths };
    const { error } = await supabase.from("objects").update(update).eq("id", object.id);
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    await qc.invalidateQueries({ queryKey: ["board"] });
    setSelected(null); toast.success(ru ? "Файл привязан" : "File linked");
  };

  return <div>
    <div className="mb-5 flex flex-wrap items-center gap-3">
      <div className="flex gap-1" role="tablist" aria-label={ru ? "Тип медиа" : "Media type"}>
        {(["photo", "video", "document"] as const).map((k) => <Button key={k} role="tab" aria-selected={kind === k} variant={kind === k ? "secondary" : "ghost"} size="sm" onClick={() => setKind(k)}>
          {k === "photo" ? (ru ? "Фото" : "Photos") : k === "video" ? (ru ? "Видео" : "Videos") : (ru ? "Документы" : "Documents")} · {items.filter((i) => i.kind === k).length}
        </Button>)}
      </div>
      <div className="relative w-full max-w-xs"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><Input aria-label={ru ? "Поиск медиа" : "Search media"} placeholder={ru ? "Поиск файлов и проектов" : "Search files and projects"} className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} /></div>
    </div>
    {kind === "video" && <div className="mb-5 flex gap-1">{(["all", "landscape", "portrait"] as const).map((f) => <Button size="sm" variant={format === f ? "secondary" : "ghost"} key={f} onClick={() => setFormat(f)}>{f === "all" ? (ru ? "Все форматы" : "All formats") : f === "portrait" ? "9:16" : "16:9"}</Button>)}</div>}
    {!list.length && <p className="py-8 text-muted-foreground">{ru ? "Файлов не найдено." : "No files found."}</p>}
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
      {list.map((i) => {
        const src = photoUrl(i.path, signed);
        return <article key={i.path} className="min-w-0">
          {i.kind === "video" ? <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl bg-muted">{src && <video src={src} controls playsInline preload="metadata" className="h-full w-full object-contain" aria-label={i.name} onLoadedMetadata={(e) => {
            const f = videoFormat(e.currentTarget.videoWidth, e.currentTarget.videoHeight);
            setFormats((prev) => prev[i.path] === f ? prev : { ...prev, [i.path]: f });
          }} />}</div> : <Button variant="ghost" className="h-auto w-full overflow-hidden rounded-xl bg-muted p-0" onClick={() => open(i)} aria-label={`${ru ? "Открыть" : "Open"} ${i.name}`}>
            <div className="grid aspect-[4/3] w-full place-items-center">{i.kind === "document" ? <FileText className="size-8 text-primary" /> : src && <img src={src} alt={i.name} className="h-full w-full object-contain" loading="lazy" />}</div>
          </Button>}
          <p className="mt-2 break-words text-xs">{i.name}</p>
          <div className="mt-1 flex items-start justify-between gap-1 text-xs text-muted-foreground">
            {i.object ? <Link to="/properties/$id" params={{ id: i.object.id }} className="min-w-0 break-words text-primary">{flag(i.region)} {i.object.title}</Link> : <span>{flag(i.region)} {ru ? "Без привязки" : "Unassigned"}</span>}
            <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" title={ru ? "Открыть файл и привязку" : "Open file and assignment"} aria-label={`${ru ? "Сведения" : "Details"} ${i.name}`} onClick={() => open(i)}><ArrowUpRight /></Button>
          </div>
        </article>;
      })}
    </div>
    <Dialog open={Boolean(selected)} onOpenChange={(v) => { if (!v && !busy) setSelected(null); }}>
      <DialogContent className="max-h-[88dvh] overflow-y-auto sm:max-w-3xl">
        <DialogTitle className="break-words pr-8">{selected?.name}</DialogTitle>
        {selected && <>
          {selected.kind === "photo" && <img src={photoUrl(selected.path, signed)} alt={selected.name} className="max-h-[55dvh] w-full object-contain" />}
          {selected.kind === "video" && <video src={photoUrl(selected.path, signed)} controls playsInline className="max-h-[55dvh] w-full" />}
          {selected.kind === "document" && selected.name.toLowerCase().endsWith(".pdf") && <iframe title={selected.name} src={photoUrl(selected.path, signed)} className="h-[50dvh] w-full border" />}
          {photoUrl(selected.path, signed) && <Button asChild variant="outline"><a href={photoUrl(selected.path, signed)} target="_blank" rel="noreferrer"><Download />{ru ? "Открыть оригинал" : "Open original"}</a></Button>}
          {selected.object ? <Button asChild variant="link"><Link to="/properties/$id" params={{ id: selected.object.id }}><Link2 />{selected.object.title}</Link></Button> : <div className="grid gap-3 border-t pt-4 sm:grid-cols-[minmax(0,1fr)_auto]">
            <select className="h-9 min-w-0 rounded-md border bg-background px-2" aria-label={ru ? "Проект для файла" : "Project for file"} value={projectId} onChange={(e) => setProjectId(e.target.value)} disabled={busy}>
              <option value="">{ru ? "Выберите проект" : "Select a project"}</option>
              {objects.filter((o) => o.country_code === selected.region).map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}
            </select>
            <Button disabled={!projectId || busy} onClick={assign}><Link2 />{busy ? "…" : ru ? "Привязать" : "Link file"}</Button>
          </div>}
        </>}
      </DialogContent>
    </Dialog>
  </div>;
}