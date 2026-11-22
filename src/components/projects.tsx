import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Film, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { PhotoGallery } from "@/components/pipeline/photo-gallery";
import { photoUrl, useSignedUrls, type ObjectRow } from "@/components/pipeline/data";
import { flag, formatPrice } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

export function ProjectCatalog({ objects, signed }: { objects: ObjectRow[]; signed: Record<string, string> }) {
  const { t, locale } = useI18n();
  const ru = locale === "ru";
  const [q, setQ] = useState("");
  const list = objects.filter((o) =>
    `${o.title} ${o.location} ${o.city} ${o.developer}`.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <div>
      <div className="relative mb-5 max-w-sm">
        <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
        <Input className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={ru ? "Поиск по проектам" : "Search projects"} />
      </div>
      {list.length === 0 && <p className="text-muted-foreground">{t("emptyObjects")}</p>}
      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((o) => (
          <article key={o.id} className="min-w-0">
            <PhotoGallery paths={o.photo_urls} signed={signed} title={o.title} compact />
            <Link to="/properties/$id" params={{ id: o.id }} className="block">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xl">{o.title}</h2>
                <span>{flag(o.country_code)}</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{[o.city, o.location].filter(Boolean).join(" · ")}</p>
              <p className="mt-2 font-mono text-xs">
                {ru ? "от " : "from "}{formatPrice(Number(o.price), o.currency, locale)}
                {o.yield_pct != null && <span className="text-primary"> · ROI {o.yield_pct}%</span>}
                {o.completion && <span className="text-muted-foreground"> · {o.completion}</span>}
              </p>
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}

export function MediaLibrary({ objects }: { objects: ObjectRow[] }) {
  const { locale } = useI18n();
  const ru = locale === "ru";
  const [kind, setKind] = useState<"photo" | "video">("photo");
  const items = objects.flatMap((o) =>
    (kind === "photo" ? o.photo_urls : o.video_urls).map((p) => ({ p, o })),
  );
  const signed = useSignedUrls(items.map((i) => i.p));
  return (
    <div>
      <div className="mb-5 flex gap-1">
        {(["photo", "video"] as const).map((k) => (
          <button key={k} onClick={() => setKind(k)} className={`rounded-md px-3 py-1.5 text-xs ${kind === k ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
            {k === "photo" ? (ru ? "Фото" : "Photos") : (ru ? "Видео" : "Videos")} ·{" "}
            {objects.reduce((n, o) => n + (k === "photo" ? o.photo_urls : o.video_urls).length, 0)}
          </button>
        ))}
      </div>
      {items.length === 0 && (
        <p className="text-muted-foreground">
          {ru ? "Пока пусто. Загрузите файлы на странице проекта." : "Nothing yet. Upload files on a project page."}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        {items.map(({ p, o }) => {
          const src = photoUrl(p, signed);
          return (
            <Link key={p} to="/properties/$id" params={{ id: o.id }} className="min-w-0">
              <div className="aspect-[4/3] overflow-hidden rounded-xl bg-muted">
                {src && (kind === "photo" ? (
                  <img src={src} alt={o.title} className="size-full object-cover" loading="lazy" />
                ) : (
                  <video src={src} className="size-full object-cover" muted preload="metadata" />
                ))}
                {!src && kind === "video" && <Film className="m-auto mt-10 size-6 text-muted-foreground" />}
              </div>
              <p className="mt-1.5 truncate text-xs text-muted-foreground">{flag(o.country_code)} {o.title}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
