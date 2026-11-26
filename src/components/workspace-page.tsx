import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { ArrowUpRight, Plus, Sparkles } from "lucide-react";
import { PhotoGallery } from "@/components/pipeline/photo-gallery";
import { workspaceNav, type WorkspaceSection } from "@/lib/workspace-nav";
import { useI18n, type DictKey } from "@/lib/i18n";
import { leadsCaptureEnabled } from "@/lib/compliance";
import { conversionPct } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  useIsTeamMember,
  passes,
  postCountry,
  useBoard,
  useSignedUrls,
  type CountryFilter,
  type LeadRow,
  type ObjectRow,
  type PostRow,
  type PostType,
} from "@/components/pipeline/data";
import {
  GenerationColumn,
  LeadsColumn,
  NewObjectsColumn,
  ReviewColumn,
  ScheduleColumn,
} from "@/components/pipeline/columns";
import {
  CreateObjectDialog,
  GenerateDialog,
  LeadDialog,
  ObjectDialog,
  PostDialog,
} from "@/components/pipeline/dialogs";
import { SkeletonCards } from "@/components/pipeline/parts";
import { ProjectCatalog, MediaLibrary } from "@/components/projects";
import { WeekSummary } from "@/components/week-summary";

type ColKey = "cNew" | "cGen" | "cReview" | "cSched" | "cLeads";

export function WorkspacePage({ section = "dashboard" }: { section?: WorkspaceSection }) {
  const { t, locale } = useI18n();
  const ru = locale === "ru";
  const pageTitle =
    workspaceNav.flatMap((g) => [...g.items]).find((i) => i.to === `/${section}`)?.label[
      ru ? 0 : 1
    ] ?? t("title");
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
    const objects = data.objects.filter(
      (o) => (o.status === "new" || o.status === "uploading") && passes(filter, o.country_code),
    );
    const posts = data.posts.filter((p) => passes(filter, postCountry(p)));
    const review = posts
      .filter((p) => p.status === "review")
      .sort((a, b) => (a.review_started_at ?? "").localeCompare(b.review_started_at ?? ""));
    const startToday = new Date();
    startToday.setHours(0, 0, 0, 0);
    const scheduled = posts
      .filter(
        (p) =>
          p.scheduled_at &&
          (p.status === "scheduled" ||
            (p.status === "published" && new Date(p.scheduled_at) >= startToday)),
      )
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

  const signed = useSignedUrls([
    ...(data?.objects.flatMap((o) => o.photo_urls) ?? []),
    ...(data?.posts.flatMap((p) => p.objects?.photo_urls ?? []) ?? []),
  ]);
  const featured =
    data?.objects.find((o) => o.status !== "archived" && o.photo_urls.length > 0) ??
    data?.objects[0];
  const allActiveObjects =
    data?.objects.filter((o) => o.status !== "archived" && o.status !== "uploading") ?? [];

  const cols: { key: ColKey; node: React.ReactNode }[] = view
    ? [
        {
          key: "cNew",
          node: (
            <NewObjectsColumn
              objects={
                section === "properties"
                  ? (data?.objects.filter(
                      (o) => o.status !== "archived" && passes(filter, o.country_code),
                    ) ?? [])
                  : view.objects
              }
              signed={signed}
              onOpen={setOpenObj}
            />
          ),
        },
        {
          key: "cGen",
          node: (
            <GenerationColumn
              posts={view.posts}
              templates={data?.templates ?? []}
              running={running}
              onPick={(ty) => {
                setGenObject(null);
                setGenType(ty);
              }}
            />
          ),
        },
        {
          key: "cReview",
          node: <ReviewColumn posts={view.review} signed={signed} onOpen={setOpenPost} />,
        },
        { key: "cSched", node: <ScheduleColumn posts={view.scheduled} onOpen={setOpenPost} /> },
        {
          key: "cLeads",
          node: <LeadsColumn leads={view.leads} total={view.kpi.leads} onOpen={setOpenLead} />,
        },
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
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 px-4 pb-6 pt-8 md:px-8">
        <div className="min-w-0">
          <p className="mb-2 font-mono text-[10px] uppercase text-muted-foreground">
            RELESTA AI / {ru ? "Рабочее пространство" : "Workspace"}
          </p>
          <h1 className="break-words font-display text-3xl md:text-4xl">{pageTitle}</h1>
        </div>
        <Button
          className="h-9 shrink-0"
          disabled={member.data !== true}
          onClick={() => setCreateOpen(true)}
        >
          <Plus />
          <span className="hidden sm:inline">{t("createObject")}</span>
          <span className="sr-only sm:hidden">{t("createObject")}</span>
        </Button>
        {!["dashboard", "analytics", "channels", "settings"].includes(section) && (
          <div className="col-span-2 mt-2 flex flex-wrap gap-1">
            {(["all", "GE", "TZ"] as CountryFilter[]).map((f) => (
              <Button
                key={f}
                size="sm"
                variant="ghost"
                onClick={() => setFilter(f)}
                className={cn("text-xs", filter === f && "bg-accent text-primary")}
              >
                {t(f === "all" ? "all" : f === "GE" ? "georgia" : f === "TZ" ? "zanzibar" : "thailand")}
              </Button>
            ))}
          </div>
        )}
      </header>

      {member.data === false ? (
        <div className="m-6 mx-auto max-w-md rounded-[10px] border bg-card p-6 text-center">
          <h2 className="text-[15px] font-semibold">{t("noAccessTitle")}</h2>
          <p className="mt-2 text-muted-foreground">{t("noAccessBody")}</p>
          <Button className="mt-4" variant="outline" onClick={() => member.refetch()}>
            {t("retry")}
          </Button>
        </div>
      ) : isError ? (
        <div className="m-6 rounded-[10px] border bg-card p-6 text-center">
          <p className="text-muted-foreground">{t("loadError")}</p>
          <Button className="mt-3" variant="outline" onClick={() => refetch()}>
            {t("retry")}
          </Button>
        </div>
      ) : (
        <>
          <section
            className={cn(
              "mx-4 grid grid-cols-2 border-y sm:grid-cols-3 md:mx-8 xl:grid-cols-5",
              !["pipeline", "dashboard", "analytics"].includes(section) && "hidden",
            )}
          >
            {(isLoading ? Array.from({ length: 5 }) : kpis).map((k, i) => {
              const kp = k as (typeof kpis)[number] | undefined;
              return (
                <div
                  key={i}
                  className={cn(
                    "border-b border-r px-4 py-3 md:px-6 lg:border-b-0",
                    kp?.hi && "bg-lead-soft/60",
                    i === 4 && "lg:border-r-0",
                  )}
                >
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    {kp?.dot && <i className={cn("h-1.5 w-1.5 rounded-full", kp.dot)} />}
                    {kp ? (
                      section === "dashboard" && i === 4 ? (
                        ru ? (
                          "Запланировано"
                        ) : (
                          "Scheduled"
                        )
                      ) : (
                        t(kp.k)
                      )
                    ) : (
                      <span className="h-3 w-20 animate-pulse rounded bg-muted" />
                    )}
                  </div>
                  <div className={cn("font-mono text-[22px] font-semibold", kp?.tone)}>
                    {kp
                      ? section === "dashboard" && i === 4
                        ? view?.scheduled.filter((p) => p.status === "scheduled").length
                        : kp.v
                      : "—"}
                  </div>
                </div>
              );
            })}
          </section>

          {/* Mobile / tablet-portrait: column tabs */}
          <nav
            className={cn(
              "flex gap-1 overflow-x-auto border-b px-3 py-2 xl:hidden",
              section !== "pipeline" && "hidden",
            )}
          >
            {(["cNew", "cGen", "cReview", "cSched", "cLeads"] as ColKey[]).map((c) => (
              <Button
                variant="ghost"
                key={c}
                onClick={() => setMobileCol(c)}
                className={cn(
                  "shrink-0 rounded-md px-3 py-1.5 text-[12px] font-medium",
                  mobileCol === c ? "bg-primary text-primary-foreground" : "text-muted-foreground",
                )}
              >
                {t(c)}
              </Button>
            ))}
          </nav>

          <main className="min-w-0 flex-1 px-4 py-6 md:px-8">
            {isLoading ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <SkeletonCards n={2} />
                <SkeletonCards n={2} />
              </div>
            ) : (
              <>
                {section === "dashboard" && view && data && (
                  <WeekSummary leads={data.leads} deals={data.deals} locale={locale} />
                )}
                {section === "dashboard" && view && (
                  <div className="grid gap-8 xl:grid-cols-[minmax(0,1.5fr)_minmax(240px,1fr)]">
                    <section className="min-w-0">
                      <div className="mb-4 flex items-center justify-between">
                        <h2 className="font-display text-2xl">{ru ? "В фокусе" : "In focus"}</h2>
                        <Button asChild variant="link" size="sm">
                          <Link to="/properties">
                            {ru ? "Все объекты" : "All properties"}
                            <ArrowUpRight />
                          </Link>
                        </Button>
                      </div>
                      {featured ? (
                        <>
                          <PhotoGallery
                            paths={featured.photo_urls}
                            signed={signed}
                            title={featured.title}
                          />
                          <div className="mt-4 flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <h3 className="font-display text-2xl">{featured.title}</h3>
                              <p className="mt-1 text-xs text-muted-foreground">
                                {featured.location}
                              </p>
                            </div>
                            <Button
                              variant="outline"
                              size="icon"
                              aria-label={ru ? "Открыть объект" : "Open property"}
                              onClick={() => setOpenObj(featured)}
                            >
                              <ArrowUpRight />
                            </Button>
                          </div>
                        </>
                      ) : (
                        <p className="text-muted-foreground">{t("emptyObjects")}</p>
                      )}
                    </section>
                    <section>
                      <h2 className="mb-4 font-display text-2xl">
                        {ru ? "Требует внимания" : "Needs attention"}
                      </h2>
                      <div className="divide-y border-y">
                        {[
                          {
                            to: "/review" as const,
                            label: ru ? "На проверке" : "In review",
                            count: view.review.length,
                          },
                          {
                            to: "/calendar" as const,
                            label: ru ? "Запланировано" : "Scheduled",
                            count: view.scheduled.filter((p) => p.status === "scheduled").length,
                          },
                          {
                            to: "/leads" as const,
                            label: ru ? "Лиды" : "Leads",
                            count: view.leads.length,
                          },
                        ].map((x) => (
                          <Link
                            key={x.to}
                            to={x.to}
                            className="flex items-center gap-3 py-5 text-sm"
                          >
                            <span className="flex-1">{x.label}</span>
                            <span className="font-mono text-primary">{x.count}</span>
                            <ArrowUpRight className="size-4" />
                          </Link>
                        ))}
                      </div>
                      <Button asChild className="mt-6 w-full">
                        <Link to="/studio">
                          <Sparkles />
                          {ru ? "Создать публикацию" : "Create a publication"}
                        </Link>
                      </Button>
                    </section>
                  </div>
                )}
                {section === "properties" && data && (
                  <ProjectCatalog objects={data.objects.filter((o) => o.status !== "archived" && passes(filter, o.country_code))} signed={signed} />
                )}
                {section === "media" && data && <MediaLibrary country={filter} objects={data.objects.filter((o) => passes(filter, o.country_code))} />}
                {["pipeline", "studio", "review", "calendar", "leads"].includes(
                  section,
                ) && (
                  <div
                    className={cn(
                      "grid gap-5",
                      section === "pipeline"
                        ? "xl:grid-cols-5"
                        : section === "properties" || section === "review"
                          ? "workspace-gallery"
                          : "max-w-3xl",
                    )}
                  >
                    {cols
                      .filter(
                        (c) =>
                          section === "pipeline" ||
                          c.key ===
                            (
                              {
                                properties: "cNew",
                                studio: "cGen",
                                review: "cReview",
                                calendar: "cSched",
                                leads: "cLeads",
                              } as Record<string, string>
                            )[section],
                      )
                      .map((c) => (
                        <section
                          key={c.key}
                          className={cn(
                            section === "pipeline" && (mobileCol === c.key ? "block" : "hidden"),
                            section === "pipeline" && "xl:block",
                          )}
                        >
                          {c.node}
                        </section>
                      ))}
                  </div>
                )}
                {section === "channels" && (
                  <div className="divide-y border-y">
                    {data?.channels.map((c) => (
                      <div key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-5">
                        <div className="min-w-0">
                          <h2 className="break-words text-sm font-semibold">{c.name}</h2>
                          <p className="mt-1 break-words font-mono text-xs text-muted-foreground">
                            {c.external_id ?? "—"} · {c.locale.toUpperCase()}
                          </p>
                        </div>
                        <span className="text-xs text-primary">
                          {c.is_active
                            ? ru
                              ? "Активен"
                              : "Active"
                            : ru
                              ? "Неактивен"
                              : "Inactive"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                {section === "analytics" && data && (
                  <>
                    <WeekSummary leads={data.leads} deals={data.deals} locale={locale} />
                    <section className="max-w-3xl">
                      <h2 className="mb-4 font-display text-2xl">
                        {ru ? "По каналам за всё время" : "By channel, all time"}
                      </h2>
                      <div className="divide-y border-y">
                        {data?.channels.map((c) => (
                          <div
                            key={c.id}
                            className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-4"
                          >
                            <span className="break-words text-sm">{c.name}</span>
                            <span className="font-mono text-xs text-muted-foreground">
                              {
                                data.posts.filter(
                                  (p) => p.channel_id === c.id && p.status === "published",
                                ).length
                              }{" "}
                              {ru ? "постов" : "posts"} /{" "}
                              {data.leads.filter((l) => l.source_channel_id === c.id).length}{" "}
                              {ru ? "лидов" : "leads"}
                            </span>
                          </div>
                        ))}
                      </div>
                    </section>
                  </>
                )}
                {section === "settings" && (
                  <section className="max-w-3xl">
                    <h2 className="mb-4 font-display text-2xl">{ru ? "Заявки" : "Enquiries"}</h2>
                    <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
                      {ru
                        ? "Сбор телефонов выключен, пока нет договора с партнёром. Бот отвечает текстом и не сохраняет номер. Лендинг форму заявки не показывает."
                        : "Phone capture is off until the partner agreement is signed. The bot replies in text and does not store a number. The landing page has no enquiry form."}
                    </p>
                    <p className="mt-3 font-mono text-xs text-primary">{leadsCaptureEnabled ? (ru ? "Включено" : "On") : (ru ? "Выключено" : "Off")}</p>
                    <h2 className="mb-4 mt-10 font-display text-2xl">
                      {ru ? "Шаблоны контента" : "Content templates"}
                    </h2>
                    <div className="divide-y border-y">
                      {data?.templates.map((x) => (
                        <div key={x.id} className="py-4">
                          <h3 className="text-sm font-semibold">
                            {x.type}{" "}
                            <span className="ml-2 font-mono text-xs text-muted-foreground">
                              {x.locale.toUpperCase()} · v{x.version}
                            </span>
                          </h3>
                          <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
                            {x.system_prompt}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}
          </main>
        </>
      )}

      <CreateObjectDialog open={createOpen} onOpenChange={setCreateOpen} />
      <ObjectDialog
        obj={openObj}
        signed={signed}
        onClose={() => setOpenObj(null)}
        onGenerate={(o) => {
          setOpenObj(null);
          setGenObject(o.id);
          setGenType("listing");
        }}
      />
      <GenerateDialog
        type={genType}
        objectId={genObject}
        objects={allActiveObjects}
        onClose={() => setGenType(null)}
        onRunning={setRunning}
      />
      <PostDialog
        post={openPost}
        posts={data?.posts ?? []}
        channels={data?.channels ?? []}
        signed={signed}
        object={data?.objects.find((item) => item.id === openPost?.object_id) ?? null}
        onClose={() => setOpenPost(null)}
      />
      <LeadDialog lead={openLead} onClose={() => setOpenLead(null)} />
    </div>
  );
}
