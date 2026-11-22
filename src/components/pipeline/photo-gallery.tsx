import { useState } from "react";
import { ChevronLeft, ChevronRight, ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { photoUrl } from "./data";

export function PhotoGallery({
  paths,
  signed,
  title,
  compact = false,
}: {
  paths: string[];
  signed: Record<string, string>;
  title: string;
  compact?: boolean;
}) {
  const { locale } = useI18n();
  const [selected, setSelected] = useState(0);
  if (!paths.length) return null;
  const index = selected < paths.length ? selected : 0;
  const src = photoUrl(paths[index], signed);
  const previous = locale === "ru" ? "Предыдущее фото" : "Previous photo";
  const next = locale === "ru" ? "Следующее фото" : "Next photo";
  return (
    <div className={cn("min-w-0", compact && "mb-2")} onKeyDown={(e) => e.stopPropagation()}>
      <div
        className={cn(
          "relative overflow-hidden rounded-2xl bg-muted",
          compact ? "aspect-[3/2]" : "aspect-[3/2] max-h-[480px]",
        )}
      >
        {src ? (
          <img
            src={src}
            alt={`${title} · ${index + 1}/${paths.length}`}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="grid h-full place-items-center text-muted-foreground">
            <ImageIcon className="h-6 w-6" />
          </div>
        )}
        {paths.length > 1 && (
          <>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              className="absolute left-1 top-1/2 h-7 w-7 -translate-y-1/2 border shadow-sm"
              aria-label={previous}
              title={previous}
              onClick={(e) => {
                e.stopPropagation();
                setSelected((index + paths.length - 1) % paths.length);
              }}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              className="absolute right-1 top-1/2 h-7 w-7 -translate-y-1/2 border shadow-sm"
              aria-label={next}
              title={next}
              onClick={(e) => {
                e.stopPropagation();
                setSelected((index + 1) % paths.length);
              }}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
            <span className="absolute bottom-1 right-1 rounded border bg-surface px-1.5 py-0.5 font-mono text-[10px] text-foreground">
              {index + 1}/{paths.length}
            </span>
          </>
        )}
      </div>
      {!compact && paths.length > 1 && (
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {paths.map((path, i) => (
            <Button
              key={`${path}-${i}`}
              type="button"
              variant="outline"
              className={cn(
                "h-12 w-16 shrink-0 overflow-hidden p-0",
                i === index && "ring-2 ring-primary",
              )}
              aria-label={`${locale === "ru" ? "Фото" : "Photo"} ${i + 1}`}
              aria-pressed={i === index}
              onClick={(e) => {
                e.stopPropagation();
                setSelected(i);
              }}
            >
              <img
                src={photoUrl(path, signed)}
                alt=""
                className="h-full w-full object-cover"
                loading="lazy"
              />
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
