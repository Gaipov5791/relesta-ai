import { Send, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PhotoGallery } from "@/components/pipeline/photo-gallery";
import { deepLink } from "@/lib/format";
import { useI18n, type Locale } from "@/lib/i18n";

export function TelegramPreview({
  title,
  body,
  disclaimer,
  paths,
  signed,
  number,
  language,
  channel,
}: {
  title: string;
  body: string;
  disclaimer: string;
  paths: string[];
  signed: Record<string, string>;
  number?: number;
  language: Locale;
  channel: string;
}) {
  const { locale } = useI18n();
  return (
    <section
      aria-label={locale === "ru" ? "Telegram-превью" : "Telegram preview"}
      className="min-w-0 overflow-hidden rounded-lg border bg-lead-soft"
    >
      <div className="flex items-center gap-3 border-b bg-surface p-4">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-lead text-primary-foreground">
          <Send className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="break-words text-sm font-semibold">{channel || "Relesta AI"}</p>
          <p className="text-xs text-muted-foreground">Telegram · {language.toUpperCase()}</p>
        </div>
      </div>
      <div className="p-3 sm:p-5">
        <div className="overflow-hidden rounded-lg bg-surface">
          <PhotoGallery paths={paths} signed={signed} title={title || "Relesta AI"} compact />
          <div className="p-4">
            <h3 className="break-words text-sm font-bold">{title || "—"}</h3>
            <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed">
              {body || "—"}
            </p>
            {disclaimer && (
              <p className="mt-4 whitespace-pre-wrap break-words text-xs italic text-muted-foreground">
                {disclaimer}
              </p>
            )}
            <div className="mt-3 flex justify-end gap-1 font-mono text-[10px] text-muted-foreground">
              {number ? `#P-${number}` : "RU / EN"}
              <CheckCheck className="size-3" />
            </div>
          </div>
        </div>
        {number && (
          <Button asChild variant="secondary" className="mt-2 w-full">
            <a href={deepLink(number, language)} target="_blank" rel="noreferrer">
              {language === "ru" ? "Узнать цену" : "Get the price"}
              <Send />
            </a>
          </Button>
        )}
      </div>
    </section>
  );
}
