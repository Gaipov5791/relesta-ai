import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function ColumnHead({
  title,
  meta,
  metaClass,
}: {
  title: string;
  meta?: ReactNode;
  metaClass?: string;
}) {
  return (
    <div className="flex items-center justify-between px-1 pb-2.5 pt-1">
      <span className="text-[12.5px] font-semibold">{title}</span>
      {meta !== undefined && (
        <span className={cn("font-mono text-[12px] text-muted-foreground", metaClass)}>{meta}</span>
      )}
    </div>
  );
}

export function Card({
  children,
  className,
  onClick,
  accent,
}: {
  children: ReactNode;
  className?: string | undefined;
  onClick?: (() => void) | undefined;
  accent?: "wait" | "lead" | "ok" | undefined;
}) {
  return (
    <div
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={(e) =>
        onClick && (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onClick())
      }
      className={cn(
        "rounded-xl border bg-card text-left transition-colors",
        onClick &&
          "cursor-pointer hover:border-ring focus-visible:outline-2 focus-visible:outline-ring",
        accent === "wait" && "border-l-[3px] border-l-wait",
        accent === "lead" && "border-l-[3px] border-l-lead",
        accent === "ok" && "border-l-[3px] border-l-ok",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Chip({
  children,
  tone = "plain",
}: {
  children: ReactNode;
  tone?: "plain" | "wait" | "lead" | "ok";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded px-1.5 py-0.5 font-mono text-[10.5px]",
        tone === "plain" && "border bg-background text-muted-foreground",
        tone === "wait" && "bg-wait-soft text-wait",
        tone === "lead" && "bg-lead-soft text-lead",
        tone === "ok" && "bg-ok-soft text-ok",
      )}
    >
      {children}
    </span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-[10px] border border-dashed px-4 py-6 text-center text-[12px] text-muted-foreground">
      {children}
    </div>
  );
}

export function SkeletonCards({ n = 3 }: { n?: number }) {
  return (
    <div className="grid gap-2">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="h-20 animate-pulse rounded-[10px] border bg-card" />
      ))}
    </div>
  );
}
