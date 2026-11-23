import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { PhotoGallery } from "@/components/pipeline/photo-gallery";
import { type ObjectRow } from "@/components/pipeline/data";
export { MediaLibrary } from "@/components/media-library";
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

