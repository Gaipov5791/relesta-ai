import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Sparkles,
  TrendingUp,
  Palmtree,
  Timer,
  BookOpen,
  ArrowUpRight,
  Search,
  Loader2,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  List,
  Clock,
  CheckCheck,
} from "lucide-react";
import { addDays, addMonths, startOfMonth, startOfWeek, isSameMonth } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  boardQuery,
  useIsTeamMember,
  useSignedUrls,
  type PostRow,
  type ObjectRow,
  type Channel,
} from "@/components/pipeline/data";
import { useI18n, type DictKey } from "@/lib/i18n";
import { contentFormats, localDateKey, type ContentFormat } from "@/lib/content";
import { flag } from "@/lib/format";
import { generatePosts } from "@/lib/posts.functions";
import { cn } from "@/lib/utils";
import { PostEditor } from "./post-editor";
import { TelegramPreview } from "./telegram-preview";
import { PhotoGallery } from "@/components/pipeline/photo-gallery";

type Section = "studio" | "review" | "calendar";
const formatIcons = {
  investment: TrendingUp,
  lifestyle: Palmtree,
  urgent: Timer,
  educational: BookOpen,
};
const heading = {
  studio: ["AI-студия", "AI Studio"],
  review: ["Очередь согласования", "Approval queue"],
  calendar: ["Календарь публикаций", "Publication calendar"],
};
export function ContentWorkspace({ section }: { section: Section }) {
  const { locale, t } = useI18n();
  const ru = locale === "ru";
  const { data } = useSuspenseQuery(boardQuery);
  const member = useIsTeamMember();
  const [region, setRegion] = useState("all");
  const [channel, setChannel] = useState("all");
  const [selectedId, setSelectedId] = useState("");
  const signed = useSignedUrls(data.objects.flatMap((o) => o.photo_urls));
  const objects = data.objects.filter(
    (o) =>
      o.status !== "archived" &&
      o.status !== "uploading" &&
      (region === "all" || o.country_code === region),
  );
  const posts = data.posts.filter(
    (p) =>
      (region === "all" || p.objects?.country_code === region) &&
      (channel === "all" || p.channel_id === channel),
  );
  const selected = data.posts.find((p) => p.id === selectedId);
  const editor = selected && (
    <PostEditor
      key={`${selected.id}:${selected.edit_count}:${selected.status}:${selected.scheduled_at}`}
      post={selected}
      posts={data.posts}
      channels={data.channels}
      signed={signed}
      object={data.objects.find((item) => item.id === selected.object_id) ?? null}
      onDone={() => setSelectedId("")}
    />
  );
  return (
    <div className="min-w-0 px-4 py-8 text-sm md:px-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="mb-2 font-mono text-[10px] uppercase text-muted-foreground">
            RELESTA AI / {ru ? "Контент" : "Content"}
          </p>
          <h1 className="break-words font-display text-3xl md:text-4xl">
            {heading[section]?.[ru ? 0 : 1]}
          </h1>
        </div>
        {section !== "studio" && (
          <Button asChild variant="outline">
            <Link to="/studio">
              <Sparkles />
              {ru ? "Создать пост" : "Create post"}
            </Link>
          </Button>
        )}
      </header>
      {member.data === false ? (
        <section className="border-y py-8">
          <h2 className="font-display text-2xl">{t("noAccessTitle")}</h2>
          <p className="mt-3 text-muted-foreground">{t("noAccessBody")}</p>
          <Button className="mt-4" variant="outline" onClick={() => member.refetch()}>
            {t("retry")}
          </Button>
        </section>
      ) : member.data !== true ? (
        <div className="h-40 animate-pulse bg-muted" />
      ) : (
        <>
          <div className="mb-7 flex flex-wrap items-center justify-between gap-3 border-y py-3">
            <div className="flex gap-1">
              {(["all", "GE", "TZ"] as const).map((r) => (
                <Button
                  key={r}
                  size="sm"
                  variant={region === r ? "secondary" : "ghost"}
                  onClick={() => {
                    setRegion(r);
                    setSelectedId("");
                  }}
                  aria-pressed={region === r}
                >
                  {t(r === "all" ? "all" : r === "GE" ? "georgia" : "zanzibar")}
                </Button>
              ))}
            </div>
            {section !== "studio" && (
              <Select value={channel} onValueChange={setChannel}>
                <SelectTrigger
                  className="w-full sm:w-56"
                  aria-label={ru ? "Фильтр каналов" : "Filter channels"}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{ru ? "Все каналы" : "All channels"}</SelectItem>
                  {data.channels.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {section === "studio" && (
              <div className="font-mono text-xs text-muted-foreground">
                RU + EN · {posts.filter((p) => p.status === "review").length}{" "}
                {ru ? "на проверке" : "in review"}
              </div>
            )}
          </div>
          {section === "studio" && (
            <Studio
              key={region}
              objects={objects}
              channels={data.channels}
              posts={posts}
              signed={signed}
              onSelect={setSelectedId}
              editor={editor}
            />
          )}
          {section === "review" && (
            <>
              {editor}
              <div className={editor ? "hidden" : ""}>
                <ReviewQueue posts={posts} onSelect={setSelectedId} signed={signed} />
              </div>
            </>
          )}
          {section === "calendar" && (
            <>
              {editor}
              <div className={editor ? "hidden" : ""}>
                <PublicationCalendar posts={posts} onSelect={setSelectedId} />
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

function Studio({
  objects,
  channels,
  posts,
  signed,
  onSelect,
  editor,
}: {
  objects: ObjectRow[];
  channels: Channel[];
  posts: PostRow[];
  signed: Record<string, string>;
  onSelect: (id: string) => void;
  editor: React.ReactNode;
}) {
  const { t, locale } = useI18n();
  const ru = locale === "ru";
  const qc = useQueryClient();
  const generate = useServerFn(generatePosts);
  const [format, setFormat] = useState<ContentFormat>("investment");
  const [objectId, setObjectId] = useState(objects[0]?.id ?? "none");
  const [channelId, setChannelId] = useState("none");
  const [brief, setBrief] = useState("");
  const [count, setCount] = useState("1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const object = objects.find((o) => o.id === objectId);
  const run = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await generate({
        data: {
          type: format,
          objectId: objectId === "none" ? null : objectId,
          channelId: channelId === "none" ? null : channelId,
          brief,
          count: Number(count),
        },
      });
      await qc.invalidateQueries({ queryKey: ["board"] });
      const fresh = qc.getQueryData(boardQuery.queryKey);
      const created = fresh?.posts.find((p) => result.created.includes(p.number));
      if (created) onSelect(created.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      await qc.invalidateQueries({ queryKey: ["board"] });
      setBusy(false);
    }
  };
  if (editor) return <>{editor}</>;
  return (
    <div className="space-y-8">
      <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(260px,0.85fr)]">
        <section className="min-w-0 space-y-5">
          <div>
            <h2 className="mb-3 font-display text-2xl">
              {ru ? "Новая публикация" : "New publication"}
            </h2>
            <div
              className="grid grid-cols-2 gap-2"
              role="radiogroup"
              aria-label={ru ? "Формат поста" : "Post format"}
            >
              {contentFormats.map((f) => {
                const Icon = formatIcons[f];
                return (
                  <Button
                    key={f}
                    role="radio"
                    aria-checked={format === f}
                    variant={format === f ? "secondary" : "outline"}
                    disabled={busy}
                    onClick={() => setFormat(f)}
                    className="h-auto min-h-12 justify-start whitespace-normal px-3 text-left"
                  >
                    <Icon />
                    {t(f)}
                  </Button>
                );
              })}
            </div>
          </div>
          <div className="min-w-0 space-y-2">
            <Label>{ru ? "Проект" : "Project"}</Label>
            <Select value={objectId} onValueChange={setObjectId} disabled={busy}>
              <SelectTrigger aria-label={ru ? "Проект" : "Project"} className="w-full min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t("genGeneral")}</SelectItem>
                {objects.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {flag(o.country_code)} {o.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="generation-brief">
              {ru ? "Редакционное задание" : "Editorial brief"}
            </Label>
            <Textarea
              id="generation-brief"
              aria-label={ru ? "Редакционное задание" : "Editorial brief"}
              value={brief}
              onChange={(e) => setBrief(e.target.value)}
              rows={3}
              maxLength={3000}
              disabled={busy}
            />
          </div>
          <div className="grid min-w-0 gap-4 sm:grid-cols-[minmax(0,1fr)_100px]">
            <div className="min-w-0 space-y-2">
              <Label>{t("channel")}</Label>
              <Select value={channelId} onValueChange={setChannelId} disabled={busy}>
                <SelectTrigger aria-label={t("channel")} className="w-full min-w-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">
                    {ru ? "Выбрать при согласовании" : "Choose during approval"}
                  </SelectItem>
                  {channels
                    .filter((c) => c.is_active)
                    .map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name} · {c.locale.toUpperCase()}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t("genCount")}</Label>
              <Select value={count} onValueChange={setCount} disabled={busy}>
                <SelectTrigger aria-label={t("genCount")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["1", "2", "3"].map((n) => (
                    <SelectItem key={n} value={n}>
                      {n}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {object && (
            <div className="flex flex-wrap items-center gap-2 border-y py-3 text-xs text-muted-foreground">
              <span>{object.title}</span>
              <span>
                · {object.photo_urls.length} {t("photos")}
              </span>
              <Button asChild variant="link" size="sm" className="ml-auto">
                <Link to="/properties/$id" params={{ id: object.id }}>
                  {ru ? "Источники" : "Sources"}
                  <ArrowUpRight />
                </Link>
              </Button>
            </div>
          )}
          {error && (
            <p role="alert" className="break-words text-destructive">
              {error}
            </p>
          )}
          <Button onClick={run} disabled={busy} className="w-full sm:w-auto">
            {busy ? <Loader2 className="animate-spin" /> : <Sparkles />}
            {busy ? t("generating") : `${t("generate")} RU + EN`}
          </Button>
        </section>
        {!editor && (
          <section className="min-w-0 self-start">
            <h2 className="mb-3 font-display text-2xl">Telegram</h2>
            <TelegramPreview
              title={object?.title ?? "Relesta AI"}
              body=""
              disclaimer=""
              paths={object?.photo_urls ?? []}
              signed={signed}
              language="ru"
              channel={channels.find((c) => c.id === channelId)?.name ?? "Relesta AI"}
            />
          </section>
        )}
        {editor && (
          <section className="min-w-0">
            <h2 className="mb-3 font-display text-2xl">
              {ru ? "Последние публикации" : "Recent publications"}
            </h2>
            <PostList posts={posts.slice(0, 5)} onSelect={onSelect} />
          </section>
        )}
      </div>
      {editor || (
        <section className="border-t pt-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl">
              {ru ? "Последние публикации" : "Recent publications"}
            </h2>
            <Button asChild variant="link" size="sm">
              <Link to="/review">
                {ru ? "На проверку" : "Review queue"}
                <ArrowUpRight />
              </Link>
            </Button>
          </div>
          <PostList posts={posts.slice(0, 6)} onSelect={onSelect} />
        </section>
      )}
    </div>
  );
}

function PostList({ posts, onSelect }: { posts: PostRow[]; onSelect: (id: string) => void }) {
  const { locale } = useI18n();
  if (!posts.length)
    return (
      <p className="py-6 text-muted-foreground">
        {locale === "ru" ? "Публикаций пока нет." : "No publications yet."}
      </p>
    );
  return (
    <div className="divide-y border-y">
      {posts.map((p) => (
        <Button
          key={p.id}
          variant="ghost"
          onClick={() => onSelect(p.id)}
          className="h-auto w-full justify-start gap-4 rounded-none py-4 text-left"
        >
          <span className="shrink-0 font-mono text-xs text-muted-foreground">#P-{p.number}</span>
          <span className="min-w-0 flex-1 whitespace-normal break-words text-sm">
            {(p.post_translations.find((tr) => tr.locale === locale) ?? p.post_translations[0])
              ?.title ?? "—"}
            <span className="mt-1 block text-xs font-normal text-muted-foreground">
              {p.objects?.title ?? "Relesta AI"} ·{" "}
              {p.status === "review"
                ? locale === "ru"
                  ? "На проверке"
                  : "In review"
                : p.status === "scheduled"
                  ? locale === "ru"
                    ? "Запланировано"
                    : "Scheduled"
                  : p.status === "rejected"
                    ? locale === "ru"
                      ? "Отклонено"
                      : "Rejected"
                    : locale === "ru"
                      ? "Опубликовано"
                      : "Published"}
            </span>
          </span>
          <ArrowUpRight className="shrink-0" />
        </Button>
      ))}
    </div>
  );
}

function ReviewQueue({
  posts,
  onSelect,
  signed,
}: {
  posts: PostRow[];
  onSelect: (id: string) => void;
  signed: Record<string, string>;
}) {
  const { t, locale } = useI18n();
  const [status, setStatus] = useState("review");
  const [query, setQuery] = useState("");
  const list = posts
    .filter(
      (p) =>
        p.status === status &&
        `${p.number} ${p.objects?.title ?? ""} ${p.post_translations.map((x) => `${x.title} ${x.body}`).join(" ")}`
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort((a, b) => (a.review_started_at ?? "").localeCompare(b.review_started_at ?? ""));
  return (
    <section className="min-w-0">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1">
          {["review", "rejected"].map((s) => (
            <Button
              key={s}
              size="sm"
              variant={status === s ? "secondary" : "ghost"}
              onClick={() => setStatus(s)}
            >
              {s === "review"
                ? locale === "ru"
                  ? "На проверке"
                  : "In review"
                : locale === "ru"
                  ? "Отклонённые"
                  : "Rejected"}{" "}
              · {posts.filter((p) => p.status === s).length}
            </Button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <Input
            aria-label={locale === "ru" ? "Поиск публикаций" : "Search publications"}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>
      {!list.length && (
        <div className="border-y py-10">
          <p className="text-muted-foreground">
            {locale === "ru" ? "Публикаций не найдено." : "No publications found."}
          </p>
          <Button asChild variant="link" className="mt-3 px-0">
            <Link to="/studio">
              <Sparkles />
              {t("generate")}
            </Link>
          </Button>
        </div>
      )}
      <div className="grid items-start gap-5 md:grid-cols-2 xl:grid-cols-3">
        {list.map((p) => (
          <ReviewCard key={p.id} post={p} signed={signed} onSelect={onSelect} />
        ))}
      </div>
    </section>
  );
}

function ReviewCard({
  post,
  signed,
  onSelect,
}: {
  post: PostRow;
  signed: Record<string, string>;
  onSelect: (id: string) => void;
}) {
  const { t, locale } = useI18n();
  const tr = post.post_translations.find((x) => x.locale === locale) ?? post.post_translations[0];
  return (
    <article className="min-w-0 overflow-hidden rounded-lg border bg-surface">
      <div className="p-4">
        <div className="mb-3 flex justify-between gap-2 font-mono text-xs text-muted-foreground">
          <span>#P-{post.number}</span>
          <span>RU + EN</span>
        </div>
        <PhotoGallery
          paths={post.objects?.photo_urls ?? []}
          signed={signed}
          title={post.objects?.title ?? tr?.title ?? "Relesta AI"}
          compact
        />
        <h3 className="mt-3 break-words text-base font-semibold">{tr?.title ?? "—"}</h3>
        <p className="mt-2 line-clamp-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">
          {tr?.body ?? ""}
        </p>
        <p className="mt-3 break-words text-xs text-muted-foreground">
          {post.objects?.title ?? "Relesta AI"} · {t(post.type as DictKey)}
        </p>
        <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
          <Clock className="size-3" />
          {new Date(post.review_started_at ?? post.created_at).toLocaleString(
            locale === "ru" ? "ru-RU" : "en-GB",
            { dateStyle: "short", timeStyle: "short" },
          )}
        </p>
        <Button onClick={() => onSelect(post.id)} variant="outline" className="mt-4 w-full">
          {locale === "ru" ? "Открыть на проверку" : "Open for review"}
          <ArrowUpRight />
        </Button>
      </div>
    </article>
  );
}

function PublicationCalendar({
  posts,
  onSelect,
}: {
  posts: PostRow[];
  onSelect: (id: string) => void;
}) {
  const { locale } = useI18n();
  const ru = locale === "ru";
  const [month, setMonth] = useState(startOfMonth(new Date()));
  const [day, setDay] = useState(localDateKey(new Date()));
  const [mode, setMode] = useState("month");
  const scheduled = posts
    .filter(
      (p) =>
        (p.status === "scheduled" || p.status === "published") &&
        (p.scheduled_at || p.published_at),
    )
    .sort((a, b) =>
      (a.scheduled_at ?? a.published_at ?? "").localeCompare(
        b.scheduled_at ?? b.published_at ?? "",
      ),
    );
  const dateFor = (p: PostRow) => new Date(p.scheduled_at ?? p.published_at ?? p.created_at);
  const start = startOfWeek(month, { weekStartsOn: 1 });
  const days = Array.from({ length: 42 }, (_, n) => addDays(start, n));
  const agenda =
    mode === "list"
      ? scheduled.filter((p) => isSameMonth(dateFor(p), month))
      : scheduled.filter((p) => localDateKey(dateFor(p)) === day);
  return (
    <section className="min-w-0">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            title={ru ? "Предыдущий месяц" : "Previous month"}
            aria-label={ru ? "Предыдущий месяц" : "Previous month"}
            onClick={() => setMonth(addMonths(month, -1))}
          >
            <ChevronLeft />
          </Button>
          <h2 className="min-w-0 font-display text-xl">
            {month.toLocaleDateString(ru ? "ru-RU" : "en-GB", { month: "long", year: "numeric" })}
          </h2>
          <Button
            variant="ghost"
            size="icon"
            title={ru ? "Следующий месяц" : "Next month"}
            aria-label={ru ? "Следующий месяц" : "Next month"}
            onClick={() => setMonth(addMonths(month, 1))}
          >
            <ChevronRight />
          </Button>
        </div>
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setMonth(startOfMonth(new Date()));
              setDay(localDateKey(new Date()));
            }}
          >
            {ru ? "Сегодня" : "Today"}
          </Button>
          <Button
            variant={mode === "month" ? "secondary" : "ghost"}
            size="icon"
            title={ru ? "Месяц" : "Month"}
            aria-label={ru ? "Месяц" : "Month"}
            onClick={() => setMode("month")}
          >
            <CalendarDays />
          </Button>
          <Button
            variant={mode === "list" ? "secondary" : "ghost"}
            size="icon"
            title={ru ? "Список" : "List"}
            aria-label={ru ? "Список" : "List"}
            onClick={() => setMode("list")}
          >
            <List />
          </Button>
        </div>
      </div>
      {mode === "month" && (
        <div className="mb-8 min-w-0">
          <div className="grid grid-cols-7 border-b">
            {days.slice(0, 7).map((d) => (
              <div
                key={localDateKey(d)}
                className="py-3 text-center font-mono text-xs text-muted-foreground"
              >
                {d.toLocaleDateString(ru ? "ru-RU" : "en-GB", { weekday: "short" })}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 border-l">
            {days.map((d) => {
              const key = localDateKey(d);
              const events = scheduled.filter((p) => localDateKey(dateFor(p)) === key);
              return (
                <div
                  key={key}
                  className={cn(
                    "min-w-0 border-b border-r px-1 py-2 sm:px-2",
                    day === key && "bg-accent",
                    !isSameMonth(d, month) && "opacity-45",
                  )}
                >
                  <Button
                    variant="ghost"
                    className={cn(
                      "h-auto min-h-16 w-full min-w-0 flex-col gap-2 px-0 sm:min-h-20",
                      key === localDateKey(new Date()) && "text-primary font-bold",
                    )}
                    onClick={() => setDay(key)}
                    aria-label={`${key} · ${events.length} ${ru ? "публикаций" : "publications"}`}
                    aria-pressed={day === key}
                  >
                    <span className="font-mono text-xs">{d.getDate()}</span>
                    {events.length > 0 ? (
                      <span className="grid size-5 place-items-center rounded-full bg-primary font-mono text-[10px] text-primary-foreground">
                        {events.length}
                      </span>
                    ) : (
                      <span className="size-5" />
                    )}
                  </Button>
                  <div className="hidden space-y-1 xl:block">
                    {events.slice(0, 2).map((p) => (
                      <Button
                        key={p.id}
                        size="sm"
                        variant="ghost"
                        className="h-auto w-full justify-start px-1 py-1 text-left"
                        onClick={() => onSelect(p.id)}
                      >
                        <span className="truncate font-mono text-[10px]">
                          {dateFor(p).toLocaleTimeString("en-GB", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}{" "}
                          · #P-{p.number}
                        </span>
                      </Button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      <h3 className="mb-4 font-display text-2xl">
        {mode === "month"
          ? new Date(`${day}T12:00:00`).toLocaleDateString(ru ? "ru-RU" : "en-GB", {
              day: "numeric",
              month: "long",
            })
          : ru
            ? "Публикации месяца"
            : "Monthly publications"}
      </h3>
      {!agenda.length && (
        <p className="border-y py-8 text-muted-foreground">
          {ru ? "Публикаций на эти даты нет." : "No publications on these dates."}
        </p>
      )}
      <div className="divide-y border-y">
        {agenda.map((p) => (
          <Button
            key={p.id}
            variant="ghost"
            className="h-auto w-full justify-start gap-3 rounded-none py-4 text-left"
            onClick={() => onSelect(p.id)}
          >
            <span className="shrink-0 font-mono text-xs text-primary">
              {mode === "list" && (
                <span className="mb-1 block">
                  {dateFor(p).toLocaleDateString(ru ? "ru-RU" : "en-GB", {
                    day: "numeric",
                    month: "short",
                  })}
                </span>
              )}
              {dateFor(p).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
            </span>
            <span className="min-w-0 flex-1 whitespace-normal break-words">
              <span className="text-xs text-muted-foreground">
                #P-{p.number} · {p.channels?.name ?? "—"}
              </span>
              <span className="mt-1 block">
                {(p.post_translations.find((x) => x.locale === locale) ?? p.post_translations[0])
                  ?.title ?? "—"}
              </span>
            </span>
            {p.status === "published" ? (
              <CheckCheck className="shrink-0 text-ok" />
            ) : (
              <Clock className="shrink-0 text-wait" />
            )}
          </Button>
        ))}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        {Intl.DateTimeFormat().resolvedOptions().timeZone}
      </p>
    </section>
  );
}
