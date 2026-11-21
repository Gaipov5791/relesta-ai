import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useI18n, type DictKey } from "@/lib/i18n";
import { conversionPct } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useIsTeamMember, passes, postCountry, useBoard, useSignedUrls, type CountryFilter, type LeadRow, type ObjectRow, type PostRow, type PostType } from "@/components/pipeline/data";
import { GenerationColumn, LeadsColumn, NewObjectsColumn, ReviewColumn, ScheduleColumn } from "@/components/pipeline/columns";
import { CreateObjectDialog, GenerateDialog, LeadDialog, ObjectDialog, PostDialog } from "@/components/pipeline/dialogs";
import { SkeletonCards } from "@/components/pipeline/parts";

export const Route = createFileRoute("/_authenticated/pipeline")({
  head: () => ({
    meta: [
      { title: "Конвейер постов и атрибуция лидов — Relesta AI" },
      { name: "description", content: "Объекты, AI-генерация RU/EN, апрув в Telegram, расписание и лиды со сквозной атрибуцией." },
      { property: "og:title", content: "Конвейер постов и атрибуция лидов — Relesta AI" },
      { property: "og:description", content: "Объекты, AI-генерация RU/EN, апрув в Telegram, расписание и лиды со сквозной атрибуцией." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Pipeline,
});

type ColKey = "cNew" | "cGen" | "cReview" | "cSched" | "cLeads";

function Pipeline() {
  const { t, locale, setLocale } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data, isLoading, isError, refetch } = useBoard();
  const member = useIsTeamMember();
  const [filter, setFilter] = useState<CountryFilter>("all");
  const [mobileCol, setMobileCol] = useState<ColKey>("cReview");
  const [createOpen, setCreateOpen] = useState(false);
  const [openObj, setOpenObj] = useState<ObjectRow | null>(null);
  const [openPost, setOpenPost] = useState<PostRow | null>(null);
  const [openLead, setOpenLead] = useState<LeadRow | null>(null);
  const [genType, setGenType] = useState<PostType | null>(null);
  const [genObject, setGenObject] = useState<string | null>(null);
  const [running, setRunning] = useState<PostType | null>(null);

  const view = useMemo(() => {
    if (!data) return null;
    const objects = data.objects.filter((o) => (o.status === "new" || o.status === "uploading") && passes(filter, o.country_code));
    const posts = data.posts.filter((p) => passes(filter, postCountry(p)));
    const review = posts.filter((p) => p.status === "review").sort((a, b) => (a.review_started_at ?? "").localeCompare(b.review_started_at ?? ""));
    const startToday = new Date();
    startToday.setHours(0, 0, 0, 0);
    const scheduled = posts
      .filter((p) => p.scheduled_at && (p.status === "scheduled" || (p.status === "published" && new Date(p.scheduled_at) >= startToday)))
      .sort((a, b) => (a.scheduled_at ?? "").localeCompare(b.scheduled_at ?? ""));
    const leads = data.leads.filter((l) => passes(filter, l.objects?.country_code));
    const withContact = leads.filter((l) => l.phone).length;
    return {
      objects,
      posts,
      review,
      scheduled,
      leads,
      kpi: {
        generated: posts.length,
        review: review.length,
        published: posts.filter((p) => p.status === "published").length,
        leads: leads.length,
        conv: conversionPct(withContact, leads.length),
      },
    };
  }, [data, filter]);

  const signed = useSignedUrls([...(data?.objects.flatMap((o) => o.photo_urls) ?? []), ...(data?.posts.flatMap((p) => p.objects?.photo_urls ?? []) ?? [])]);
  const allActiveObjects = data?.objects.filter((o) => o.status !== "archived" && o.status !== "uploading") ?? [];

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", search: { next: undefined }, replace: true });
  };

  const cols: { key: ColKey; node: React.ReactNode }[] = view
    ? [
        { key: "cNew", node: <NewObjectsColumn objects={view.objects} signed={signed} onOpen={setOpenObj} /> },
        { key: "cGen", node: <GenerationColumn posts={view.posts} templates={data?.templates ?? []} running={running} onPick={(ty) => { setGenObject(null); setGenType(ty); }} /> },
        { key: "cReview", node: <ReviewColumn posts={view.review} signed={signed} onOpen={setOpenPost} /> },
        { key: "cSched", node: <ScheduleColumn posts={view.scheduled} onOpen={setOpenPost} /> },
        { key: "cLeads", node: <LeadsColumn leads={view.leads} total={view.kpi.leads} onOpen={setOpenLead} /> },
      ]
    : [];

  const kpis: { k: DictKey; v: string; dot?: string; tone?: string; hi?: boolean }[] = view
    ? [
        { k: "kGenerated", v: String(view.kpi.generated) },
        { k: "kReview", v: String(view.kpi.review), dot: "bg-wait", tone: "text-wait" },
        { k: "kPublished", v: String(view.kpi.published), dot: "bg-ok" },
        { k: "kLeads", v: String(view.kpi.leads), dot: "bg-lead", tone: "text-lead" },
        { k: "kConv", v: `${view.kpi.conv}%`, tone: "text-lead", hi: true },
      ]
    : [];

  return (
    <div className="flex min-h-screen flex-col bg-background text-[13px] text-foreground">
      <header className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b bg-surface px-4 py-2.5 md:h-14 md:flex-nowrap md:px-6 md:py-0">
        <div className="flex items-center gap-2">
          <div className="grid h-7 w-7 place-items-center rounded-md bg-primary text-[13px] font-bold text-primary-foreground">Н</div>
          <span className="hidden font-semibold sm:inline">Nordhaus Media</span>
        </div>
        <div className="hidden h-6 w-px bg-border md:block" />
        <h1 className="order-last w-full truncate text-[15px] font-semibold leading-tight md:order-none md:w-auto md:text-[17px]">{t("title")}</h1>
        <div className="ml-auto flex items-center gap-2 md:gap-3">
          <div className="flex rounded-lg border bg-background p-0.5 text-[12px] font-medium">
            {(["all", "GE", "TH"] as CountryFilter[]).map((f) => (
              <button key={f} onClick={() => setFilter(f)} className={cn("rounded-md px-2.5 py-1.5 md:px-3", filter === f ? "bg-card shadow-sm" : "text-muted-foreground")}>
                {t(f === "all" ? "all" : f === "GE" ? "georgia" : "thailand")}
              </button>
            ))}
          </div>
          <div className="flex rounded-lg border p-0.5 font-mono text-[11px]">
            {(["ru", "en"] as const).map((l) => (
              <button key={l} onClick={() => setLocale(l)} className={cn("rounded-md px-2 py-1.5", locale === l ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>
                {l.toUpperCase()}
              </button>
            ))}
          </div>
          <Button className="h-9 rounded-lg px-3 md:px-4" disabled={member.data === false} onClick={() => setCreateOpen(true)}>
            <span className="hidden sm:inline">{t("createObject")}</span>
            <span className="sm:hidden">+</span>
          </Button>
          {member.data && (
            <Link to="/team" aria-label={locale === "ru" ? "Команда" : "Team"} title={locale === "ru" ? "Команда" : "Team"} className="text-muted-foreground hover:text-foreground">
              <Users className="h-4 w-4" />
            </Link>
          )}
          <button onClick={signOut} aria-label={t("signOut")} title={t("signOut")} className="text-muted-foreground hover:text-foreground">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {member.data === false ? (
        <div className="m-6 mx-auto max-w-md rounded-[10px] border bg-card p-6 text-center">
          <h2 className="text-[15px] font-semibold">{t("noAccessTitle")}</h2>
          <p className="mt-2 text-muted-foreground">{t("noAccessBody")}</p>
          <Button className="mt-4" variant="outline" onClick={() => member.refetch()}>{t("retry")}</Button>
        </div>
      ) : isError ? (
        <div className="m-6 rounded-[10px] border bg-card p-6 text-center">
          <p className="text-muted-foreground">{t("loadError")}</p>
          <Button className="mt-3" variant="outline" onClick={() => refetch()}>{t("retry")}</Button>
        </div>
      ) : (
        <>
          <section className="grid grid-cols-2 border-b bg-surface sm:grid-cols-3 lg:grid-cols-5">
            {(isLoading ? Array.from({ length: 5 }) : kpis).map((k, i) => {
              const kp = k as (typeof kpis)[number] | undefined;
              return (
                <div key={i} className={cn("border-b border-r px-4 py-3 md:px-6 lg:border-b-0", kp?.hi && "bg-lead-soft/60", i === 4 && "lg:border-r-0")}>
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    {kp?.dot && <i className={cn("h-1.5 w-1.5 rounded-full", kp.dot)} />}
                    {kp ? t(kp.k) : <span className="h-3 w-20 animate-pulse rounded bg-muted" />}
                  </div>
                  <div className={cn("font-mono text-[22px] font-semibold", kp?.tone)}>{kp ? kp.v : "—"}</div>
                </div>
              );
            })}
          </section>

          {/* Mobile / tablet-portrait: column tabs */}
          <nav className="flex gap-1 overflow-x-auto border-b bg-surface px-3 py-2 lg:hidden">
            {(["cNew", "cGen", "cReview", "cSched", "cLeads"] as ColKey[]).map((c) => (
              <button key={c} onClick={() => setMobileCol(c)} className={cn("shrink-0 rounded-md px-3 py-1.5 text-[12px] font-medium", mobileCol === c ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>
                {t(c)}
              </button>
            ))}
          </nav>

          <main className="flex-1 p-4">
            {isLoading ? (
              <div className="grid gap-4 lg:grid-cols-5">
                {Array.from({ length: 5 }).map((_, i) => <SkeletonCards key={i} n={i % 2 ? 2 : 3} />)}
              </div>
            ) : (
              <div className="grid gap-4 lg:grid-cols-5">
                {cols.map((c) => (
                  <section key={c.key} className={cn(mobileCol === c.key ? "block" : "hidden", "lg:block")}>
                    {c.node}
                  </section>
                ))}
              </div>
            )}
          </main>
        </>
      )}

      <CreateObjectDialog open={createOpen} onOpenChange={setCreateOpen} />
      <ObjectDialog obj={openObj} signed={signed} onClose={() => setOpenObj(null)} onGenerate={(o) => { setOpenObj(null); setGenObject(o.id); setGenType("listing"); }} />
      <GenerateDialog type={genType} objectId={genObject} objects={allActiveObjects} onClose={() => setGenType(null)} onRunning={setRunning} />
      <PostDialog post={openPost} posts={data?.posts ?? []} channels={data?.channels ?? []} signed={signed} onClose={() => setOpenPost(null)} />
      <LeadDialog lead={openLead} onClose={() => setOpenLead(null)} />
    </div>
  );
}
