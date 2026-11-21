import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { flag, formatElapsed, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Card, Chip, ColumnHead, Empty } from "./parts";
import { avatarFor, type LeadRow, type ObjectRow, type PostRow, type PostType, type Template } from "./data";
import { PhotoGallery } from "./photo-gallery";

export function NewObjectsColumn({ objects, signed, onOpen }: { objects: ObjectRow[]; signed: Record<string, string>; onOpen: (o: ObjectRow) => void }) {
  const { t, locale } = useI18n();
  return (
    <div>
      <ColumnHead title={t("cNew")} meta={objects.length} />
      <div className="grid gap-2">
        {objects.length === 0 && <Empty>{t("emptyObjects")}</Empty>}
        {objects.map((o) => {
          const uploading = o.status === "uploading";
          return (
            <Card key={o.id} onClick={() => onOpen(o)} className="p-2">
              <PhotoGallery paths={o.photo_urls} signed={signed} title={o.title} compact />
              <div className="px-1.5 pb-1">
                <div className="flex items-center justify-between">
                  <span className="text-[13.5px] font-semibold">{formatPrice(Number(o.price), o.currency, locale)}</span>
                  <span className="text-[12px]">{flag(o.country_code)}</span>
                </div>
                <div className="mt-0.5 text-[12px] text-muted-foreground">{o.title}</div>
                {uploading ? (
                  <div className="mt-2 font-mono text-[10.5px] text-wait">
                    {t("uploading")} {o.files_uploaded}/{o.files_total}
                  </div>
                ) : (
                  (o.photo_urls.length > 0 || o.file_urls.length > 0) && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {o.photo_urls.length > 0 && <Chip>{o.photo_urls.length} {t("photos")}</Chip>}
                      {o.file_urls.map((f) => (
                        <Chip key={f}>{f.split("/").pop()}</Chip>
                      ))}
                    </div>
                  )
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export function GenerationColumn({
  posts,
  templates,
  running,
  onPick,
}: {
  posts: PostRow[];
  templates: Template[];
  running: PostType | null;
  onPick: (t: PostType) => void;
}) {
  const { t } = useI18n();
  const types: PostType[] = ["tips", "market", "listing"];
  const weekAgo = Date.now() - 7 * 864e5;
  return (
    <div>
      <ColumnHead title={t("cGen")} meta={`3 ${t("batches")}`} />
      <div className="grid gap-2">
        {types.map((ty) => {
          const target = templates.find((x) => x.type === ty && x.locale === "ru")?.batch_target ?? 10;
          const done = posts.filter((p) => p.type === ty && new Date(p.created_at).getTime() > weekAgo).length;
          const pct = Math.min(100, (done / target) * 100);
          const isRunning = running === ty;
          return (
            <Card key={ty} onClick={running ? undefined : () => onPick(ty)} className={cn("px-3 py-3", running && !isRunning && "opacity-60")}>
              <div className="flex items-center justify-between">
                <span className="text-[13.5px]">{t(ty)}</span>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {isRunning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : `${done}/${target}`}
                </span>
              </div>
              <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted">
                <div className={cn("h-full rounded-full bg-primary transition-all", isRunning && "animate-pulse")} style={{ width: `${pct}%` }} />
              </div>
              {isRunning && <div className="mt-2 font-mono text-[10.5px] text-muted-foreground">{t("generating")}</div>}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

const titleFor = (p: PostRow, locale: string) =>
  (p.post_translations.find((x) => x.locale === locale) ?? p.post_translations[0])?.title ?? "—";

export function ReviewColumn({ posts, signed, onOpen }: { posts: PostRow[]; signed: Record<string, string>; onOpen: (p: PostRow) => void }) {
  const { t, locale } = useI18n();
  const now = useNow();
  return (
    <div>
      <ColumnHead title={t("cReview")} meta={posts.length} metaClass="text-wait font-semibold" />
      <div className="grid gap-2">
        {posts.length === 0 && <Empty>{t("emptyReview")}</Empty>}
        {posts.map((p) => {
          const elapsed = p.review_started_at ? now - new Date(p.review_started_at).getTime() : 0;
          const late = elapsed > 3600_000;
          const locales = p.post_translations.map((x) => x.locale).sort((a, b) => (a === "ru" ? -1 : b === "ru" ? 1 : 0));
          return (
            <Card key={p.id} accent="wait" onClick={() => onOpen(p)} className="px-3 py-3">
              <PhotoGallery paths={p.objects?.photo_urls ?? []} signed={signed} title={p.objects?.title ?? titleFor(p, locale)} compact />
              <div className="flex items-center justify-between font-mono text-[11px]">
                <span className="text-muted-foreground">#P-{p.number}</span>
                <span className={cn("font-semibold", late ? "text-destructive" : "text-wait")}>⏱ {formatElapsed(elapsed)}</span>
              </div>
              <div className="mt-1 text-[13.5px] font-medium leading-snug">{titleFor(p, locale)}</div>
              <div className="mt-2 flex items-center gap-1">
                {locales.map((l) => (
                  <Chip key={l} tone="wait">{l.toUpperCase()}</Chip>
                ))}
                {p.edit_count > 0 && <span className="ml-auto font-mono text-[10.5px] text-muted-foreground">✎ {p.edit_count}</span>}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export function ScheduleColumn({ posts, onOpen }: { posts: PostRow[]; onOpen: (p: PostRow) => void }) {
  const { t, locale } = useI18n();
  const startToday = new Date();
  startToday.setHours(0, 0, 0, 0);
  const dayKey = (d: Date) => Math.floor((d.getTime() - startToday.getTime()) / 864e5);
  const groups = new Map<number, PostRow[]>();
  posts.forEach((p) => {
    const k = dayKey(new Date(p.scheduled_at!));
    groups.set(k, [...(groups.get(k) ?? []), p]);
  });
  const label = (k: number) =>
    k === 0 ? t("today") : k === 1 ? t("tomorrow") : new Date(startToday.getTime() + k * 864e5).toLocaleDateString(locale === "ru" ? "ru-RU" : "en-GB", { day: "numeric", month: "short" });
  const keys = [...groups.keys()].sort((a, b) => a - b);
  return (
    <div>
      <ColumnHead title={t("cSched")} meta={keys.length ? label(keys[0]!) : t("today")} />
      {posts.length === 0 && <Empty>{t("emptySched")}</Empty>}
      <div className="grid gap-2">
        {keys.map((k, gi) => (
          <Card key={k} className="px-3 py-2">
            {gi > 0 && <div className="pb-1 pt-1 font-mono text-[11px] text-muted-foreground">{label(k)}</div>}
            {groups.get(k)!.map((p) => {
              const live = p.status === "published";
              const time = new Date(p.scheduled_at!).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
              const next = !live && p === posts.find((x) => x.status === "scheduled");
              return (
                <button key={p.id} onClick={() => onOpen(p)} className="flex w-full gap-3 rounded-md py-2 text-left hover:bg-muted/60">
                  <span className={cn("w-11 shrink-0 font-mono text-[12px]", next ? "font-semibold text-foreground" : "text-muted-foreground")}>{time}</span>
                  <span className={cn("border-l-2 pl-2", live ? "border-ok" : "border-border")}>
                    <span className={cn("block font-mono text-[11px]", live ? "text-ok" : "text-muted-foreground")}>
                      #P-{p.number}
                      {live && ` · ${t("wentOut")}`}
                    </span>
                    <span className="block text-[12.5px]">{p.channels?.name ?? "—"}</span>
                  </span>
                </button>
              );
            })}
          </Card>
        ))}
      </div>
    </div>
  );
}

export function LeadsColumn({ leads, total, onOpen }: { leads: LeadRow[]; total: number; onOpen: (l: LeadRow) => void }) {
  const { t } = useI18n();
  return (
    <div>
      <ColumnHead title={t("cLeads")} meta={total} metaClass="text-lead font-semibold" />
      <div className="grid gap-2">
        {leads.length === 0 && <Empty>{t("emptyLeads")}</Empty>}
        {leads.map((l) => {
          const av = avatarFor(l.name);
          return (
            <Card key={l.id} accent="lead" onClick={() => onOpen(l)} className="px-3 py-3">
              <div className="flex items-center gap-2">
                {av ? (
                  <img src={av} alt="" loading="lazy" className="h-7 w-7 rounded-full object-cover" />
                ) : (
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-lead-soft text-[11px] font-semibold text-lead">
                    {l.name.slice(0, 1)}
                  </span>
                )}
                <span className="text-[13.5px] font-medium">{l.name}</span>
                <span className="ml-auto font-mono text-[11px] text-muted-foreground">{(l.source_locale ?? "—").toUpperCase()}</span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1">
                {l.posts && <Chip tone="lead">#P-{l.posts.number}</Chip>}
                {l.source_cta && <span className="rounded border bg-card px-1.5 py-0.5 font-mono text-[10.5px]">«{l.source_cta}»</span>}
                {!l.phone && <span className="font-mono text-[10.5px] text-muted-foreground">· {t("noPhone")}</span>}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
