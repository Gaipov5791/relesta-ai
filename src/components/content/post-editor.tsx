import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Save, X, Undo2, Send, Loader2, CalendarClock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Channel, ObjectRow, PostRow } from "@/components/pipeline/data";
import { useI18n, type Locale } from "@/lib/i18n";
import { localDateTime, scheduleError, type BilingualContent } from "@/lib/content";
import { publishNow } from "@/lib/posts.functions";
import { supabase } from "@/integrations/supabase/client";
import { PublicationPackPanel } from "./publication-pack-panel";
import { TelegramPreview } from "./telegram-preview";

export function PostEditor({
  post,
  posts,
  channels,
  signed,
  object = null,
  onDone,
}: {
  post: PostRow;
  posts: PostRow[];
  channels: Channel[];
  signed: Record<string, string>;
  object?: ObjectRow | null;
  onDone?: () => void;
}) {
  const { t, locale } = useI18n();
  const ru = locale === "ru";
  const qc = useQueryClient();
  const publish = useServerFn(publishNow);
  const translation = (lang: string) => {
    const tr = post.post_translations.find((p) => p.locale === lang);
    return { title: tr?.title ?? "", body: tr?.body ?? "" };
  };
  const [content, setContent] = useState<BilingualContent>(() => ({
    ru: translation("ru"),
    en: translation("en"),
  }));
  const [disclaimer, setDisclaimer] = useState(post.disclaimer);
  const [channelId, setChannelId] = useState(post.channel_id ?? "none");
  const [slot, setSlot] = useState(
    localDateTime(
      post.scheduled_at ? new Date(post.scheduled_at) : new Date(Date.now() + 86400000),
    ),
  );
  const [language, setLanguage] = useState<Locale>("ru");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const locked = post.status === "published";
  const activeChannel = channels.find((c) => c.id === channelId);
  const setText = (lang: Locale, key: "title" | "body", value: string) =>
    setContent((old) => ({ ...old, [lang]: { ...old[lang], [key]: value } }));
  const action = async (
    name: "save" | "approve" | "reschedule" | "reject" | "review" | "publish",
  ) => {
    setError("");
    if (
      name !== "publish" &&
      (!content.ru.title.trim() ||
        !content.en.title.trim() ||
        !content.ru.body.trim() ||
        !content.en.body.trim())
    ) {
      setError(
        ru ? "Заполните заголовок и текст на RU и EN." : "Complete titles and text in RU and EN.",
      );
      return;
    }
    if (
      name === "approve" ||
      name === "reschedule" ||
      (name === "save" && post.status === "scheduled")
    ) {
      const invalid = scheduleError(slot, channelId === "none" ? "" : channelId, posts, post.id);
      if (invalid) {
        setError(
          invalid === "occupied"
            ? ru
              ? "Время в этом канале уже занято."
              : "This channel slot is occupied."
            : invalid === "channel"
              ? ru
                ? "Выберите канал."
                : "Choose a channel."
              : ru
                ? "Выберите время в будущем."
                : "Choose a future time.",
        );
        return;
      }
    }
    setBusy(name);
    try {
      if (name === "publish") {
        const changed =
          disclaimer !== post.disclaimer ||
          JSON.stringify(content) !==
            JSON.stringify({ ru: translation("ru"), en: translation("en") });
        if (
          changed ||
          channelId !== post.channel_id ||
          slot !== localDateTime(new Date(post.scheduled_at ?? Date.now()))
        )
          throw new Error(ru ? "Сначала сохраните изменения." : "Save your changes first.");
        const result = await publish({ data: { postId: post.id } });
        if (!result.ok)
          throw new Error(
            result.reason === "not_connected"
              ? ru
                ? "Telegram не подключён. Пост сохранён в календаре."
                : "Telegram is not connected. The post remains in the calendar."
              : result.message || "Publication failed",
          );
      } else {
        const scheduledAt =
          name === "approve" ||
          name === "reschedule" ||
          (name === "save" && post.status === "scheduled")
            ? new Date(slot).toISOString()
            : null;
        const { error: saveError } = await supabase.rpc("edit_content_post", {
          _input: {
            postId: post.id,
            content,
            disclaimer,
            channelId: channelId === "none" ? null : channelId,
            scheduledAt,
            action: name,
          },
        });
        if (saveError) throw saveError;
      }
      await qc.invalidateQueries({ queryKey: ["board"] });
      toast.success(
        name === "approve" || name === "reschedule"
          ? ru
            ? "Публикация запланирована"
            : "Publication scheduled"
          : t("saved"),
      );
      onDone?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e));
    } finally {
      setBusy("");
    }
  };
  return (
    <div className="min-w-0" aria-label={ru ? "Редактор публикации" : "Publication editor"}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <div>
          <span className="font-mono text-sm">#P-{post.number}</span>
          <span className="ml-3 text-xs text-muted-foreground">
            {post.status === "review"
              ? ru
                ? "На проверке"
                : "In review"
              : post.status === "scheduled"
                ? ru
                  ? "Запланировано"
                  : "Scheduled"
                : post.status === "rejected"
                  ? ru
                    ? "Отклонено"
                    : "Rejected"
                  : ru
                    ? "Опубликовано"
                    : "Published"}{" "}
            · {post.edit_count} {t("edits")}
          </span>
        </div>
        {onDone && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onDone}
            disabled={Boolean(busy)}
            title={ru ? "Закрыть редактор" : "Close editor"}
            aria-label={ru ? "Закрыть редактор" : "Close editor"}
          >
            <X />
          </Button>
        )}
      </div>
      <div className="grid min-w-0 gap-8 xl:grid-cols-[minmax(0,1.3fr)_minmax(280px,1fr)]">
        <section className="min-w-0 space-y-5">
          <div className="grid min-w-0 gap-5 lg:grid-cols-2">
            {(["ru", "en"] as const).map((lang) => (
              <div key={lang} className="min-w-0 space-y-3">
                <h3 className="font-mono text-sm text-primary">{lang.toUpperCase()}</h3>
                <Label htmlFor={`title-${lang}`}>{t("headline")}</Label>
                <Input
                  id={`title-${lang}`}
                  aria-label={`${t("headline")} ${lang.toUpperCase()}`}
                  value={content[lang].title}
                  disabled={locked || Boolean(busy)}
                  onChange={(e) => setText(lang, "title", e.target.value)}
                />
                <Label htmlFor={`body-${lang}`}>{t("body")}</Label>
                <Textarea
                  id={`body-${lang}`}
                  aria-label={`${t("body")} ${lang.toUpperCase()}`}
                  value={content[lang].body}
                  rows={10}
                  disabled={locked || Boolean(busy)}
                  onChange={(e) => setText(lang, "body", e.target.value)}
                  className="resize-y leading-relaxed"
                />
                <p className="font-mono text-xs text-muted-foreground">
                  {content[lang].title.length + content[lang].body.length}{" "}
                  {ru ? "знаков" : "characters"}
                </p>
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <Label htmlFor="post-disclaimer">{t("disclaimer")}</Label>
            <Textarea
              id="post-disclaimer"
              value={disclaimer}
              disabled={locked || Boolean(busy)}
              rows={2}
              onChange={(e) => setDisclaimer(e.target.value)}
            />
          </div>
          {!locked && (
            <div className="grid min-w-0 gap-4 sm:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <Label>{t("channel")}</Label>
                <Select value={channelId} onValueChange={setChannelId} disabled={Boolean(busy)}>
                  <SelectTrigger aria-label={t("channel")} className="w-full min-w-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{ru ? "Не выбран" : "Not selected"}</SelectItem>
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
              <div className="min-w-0 space-y-2">
                <Label htmlFor="post-slot">{t("slot")}</Label>
                <Input
                  id="post-slot"
                  aria-label={t("slot")}
                  type="datetime-local"
                  className="min-w-0"
                  value={slot}
                  disabled={Boolean(busy)}
                  onChange={(e) => setSlot(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  {Intl.DateTimeFormat().resolvedOptions().timeZone}
                </p>
              </div>
            </div>
          )}
          {error && (
            <p role="alert" className="break-words text-sm text-destructive">
              {error}
            </p>
          )}
          {!locked && (
            <div className="flex flex-wrap gap-2 border-t pt-4">
              <Button variant="outline" onClick={() => action("save")} disabled={Boolean(busy)}>
                {busy === "save" ? <Loader2 className="animate-spin" /> : <Save />}
                {t("save")}
              </Button>
              {(post.status === "review" || post.status === "rejected") && (
                <>
                  <Button
                    onClick={() => action("approve")}
                    disabled={Boolean(busy)}
                    className="h-auto min-h-9 whitespace-normal text-left"
                  >
                    {busy === "approve" ? <Loader2 className="animate-spin" /> : <Check />}
                    {t("approve")}
                  </Button>
                  {post.status === "review" && (
                    <Button
                      variant="ghost"
                      onClick={() => action("reject")}
                      disabled={Boolean(busy)}
                    >
                      <X />
                      {t("reject")}
                    </Button>
                  )}
                </>
              )}
              {post.status === "scheduled" && (
                <>
                  <Button
                    variant="outline"
                    onClick={() => action("reschedule")}
                    disabled={Boolean(busy)}
                  >
                    <CalendarClock />
                    {ru ? "Перенести" : "Reschedule"}
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => action("review")}
                    disabled={Boolean(busy)}
                    className="h-auto min-h-9 whitespace-normal"
                  >
                    <Undo2 />
                    {t("unschedule")}
                  </Button>
                  <Button onClick={() => action("publish")} disabled={Boolean(busy)}>
                    <Send />
                    {t("publishNow")}
                  </Button>
                </>
              )}
              {post.status === "rejected" && (
                <Button variant="ghost" onClick={() => action("review")} disabled={Boolean(busy)}>
                  <Undo2 />
                  {t("unschedule")}
                </Button>
              )}
            </div>
          )}
        </section>
        <section className="min-w-0 self-start">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold">{ru ? "Язык" : "Language"}</h3>
            <div className="flex gap-1">
              {(["ru", "en"] as const).map((lang) => (
                <Button
                  key={lang}
                  size="sm"
                  variant={language === lang ? "secondary" : "ghost"}
                  onClick={() => setLanguage(lang)}
                  aria-pressed={language === lang}
                >
                  {lang.toUpperCase()}
                </Button>
              ))}
            </div>
          </div>
          <PublicationPackPanel
            post={post}
            object={object}
            locale={language}
            draft={{ title: content[language].title, body: content[language].body, disclaimer }}
          />
          <h3 className="mb-3 text-sm font-semibold">Telegram</h3>
          <TelegramPreview
            title={content[language].title}
            body={content[language].body}
            disclaimer={disclaimer}
            paths={post.objects?.photo_urls ?? []}
            signed={signed}
            number={post.number}
            language={language}
            channel={activeChannel?.name ?? "Relesta AI"}
          />
        </section>
      </div>
    </div>
  );
}
