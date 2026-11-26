import { useState } from "react";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { ObjectRow, PostRow } from "@/components/pipeline/data";
import { autopostNotice } from "@/lib/autopost";
import { buildPublicationPack, type PackDestination } from "@/lib/publication-pack";

const destinations: PackDestination[] = ["telegram", "landing", "social"];

export function PublicationPackPanel({
  post,
  object,
  locale,
  draft,
}: {
  post: PostRow;
  object: ObjectRow | null;
  locale: "ru" | "en";
  draft?: { title: string; body: string; disclaimer: string };
}) {
  const ru = locale === "ru";
  const [destination, setDestination] = useState<PackDestination>("telegram");
  const pack = buildPublicationPack({
    status: post.status,
    type: post.type,
    number: post.number,
    objectId: post.object_id,
    translations: post.post_translations,
    disclaimer: post.disclaimer,
    photoPaths: object?.photo_urls ?? post.objects?.photo_urls ?? [],
    object,
    origin:
      typeof window === "undefined" ? "https://relesta-ai.lovable.app" : window.location.origin,
    destination,
    locale,
  });
  const label = {
    telegram: "Telegram",
    landing: ru ? "Лендинг" : "Landing",
    social: ru ? "Соцсеть" : "Social",
  } as const;
  const hint = {
    telegram: ru
      ? "Текст объекта, публичное фото и ссылка в бота. Публикуете вы сами."
      : "Property text, a public photo and the bot link. You publish it yourself.",
    landing: ru
      ? "Текст объекта и ссылка на карточку, если объект уже на витрине."
      : "Property text and a card link when the property is already on the site.",
    social: ru
      ? "Только учебный текст. Без объекта, доходности и призыва купить."
      : "Educational text only. No property, return or request to buy.",
  } as const;
  const saved = post.post_translations.find((item) => item.locale === locale);
  const dirty = Boolean(
    draft &&
    saved &&
    (draft.title !== saved.title ||
      draft.body !== saved.body ||
      draft.disclaimer !== post.disclaimer),
  );
  const copyPack = async () => {
    if (!pack.ready) return;
    try {
      await navigator.clipboard.writeText(pack.clipboard);
      toast.success(ru ? "Пакет скопирован" : "Pack copied");
    } catch {
      toast.error(ru ? "Скопируйте текст из поля ниже." : "Copy the text from the field below.");
    }
  };
  return (
    <section
      className="mb-6 min-w-0 border-y py-4"
      aria-label={ru ? "Пакет для ручной публикации" : "Manual publication pack"}
    >
      <h3 className="text-sm font-semibold">
        {ru ? "Пакет для ручной публикации" : "Manual publication pack"}
      </h3>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{hint[destination]}</p>
      {destination === "social" && (
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{autopostNotice(locale)}</p>
      )}
      <div className="mt-3 flex flex-wrap gap-1">
        {destinations.map((item) => (
          <Button
            key={item}
            size="sm"
            variant={destination === item ? "secondary" : "ghost"}
            onClick={() => setDestination(item)}
            aria-pressed={destination === item}
          >
            {label[item]}
          </Button>
        ))}
      </div>
      {!pack.ready ? (
        <p className="mt-3 text-sm text-muted-foreground">
          {ru
            ? "Пакет появится после одобрения этой версии. Черновик наружу не готовим."
            : "The pack appears after this version is approved. A draft is not prepared for publishing."}
        </p>
      ) : (
        <div className="mt-3 space-y-3">
          {dirty && (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {ru
                ? "В пакете одобренный текст. Сохраните правки, чтобы обновить его."
                : "The pack uses the approved text. Save your edits to update it."}
            </p>
          )}
          {pack.withheld && (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {ru
                ? "Текст объекта остаётся для Telegram и лендинга. Здесь учебная версия."
                : "The property text stays on Telegram and the landing page. This version is educational."}
            </p>
          )}
          <Textarea
            readOnly
            rows={8}
            value={pack.clipboard}
            aria-label={ru ? "Текст пакета" : "Pack text"}
            className="text-xs leading-relaxed"
          />
          <Button variant="outline" onClick={copyPack}>
            <Copy />
            {ru ? "Скопировать пакет" : "Copy pack"}
          </Button>
        </div>
      )}
    </section>
  );
}
