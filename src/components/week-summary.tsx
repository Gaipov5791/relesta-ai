import type { DealRow, LeadRow } from "@/components/pipeline/data";
import { weeklySummary } from "@/lib/weekly-summary";

export function WeekSummary({
  leads,
  deals,
  locale,
}: {
  leads: LeadRow[];
  deals: DealRow[] | null;
  locale: "ru" | "en";
}) {
  const ru = locale === "ru";
  const summary = weeklySummary(
    leads.map((lead) => ({
      created_at: lead.created_at,
      phone: lead.phone,
      source_cta: lead.source_cta,
      telegram_user_id: lead.telegram_user_id,
      source_post_id: lead.source_post_id,
      country_code: lead.objects?.country_code ?? null,
    })),
    deals,
    new Date(),
  );
  const format = new Intl.DateTimeFormat(ru ? "ru-RU" : "en-GB", {
    day: "numeric",
    month: "short",
  });
  const lastDay = new Date(summary.end);
  lastDay.setDate(lastDay.getDate() - 1);
  const missing = ru ? "Нет данных" : "No data";
  const rows = [
    {
      label: ru ? "Переходы из Telegram" : "Telegram visits",
      value: String(summary.visits),
      missing: false,
    },
    {
      label: ru ? "Обращения из Telegram" : "Telegram enquiries",
      value: String(summary.enquiries),
      missing: false,
    },
    {
      label: ru ? "Сделки" : "Deals",
      value: summary.deals == null ? missing : String(summary.deals),
      missing: summary.deals == null,
    },
    { label: ru ? "Охват соцсетей" : "Social reach", value: missing, missing: true },
  ];
  return (
    <section className="mb-10 max-w-3xl" aria-label={ru ? "Неделя" : "Week"}>
      <h2 className="font-display text-2xl">{ru ? "Эта неделя" : "This week"}</h2>
      <p className="mt-2 text-xs text-muted-foreground">
        {format.format(summary.start)} – {format.format(lastDay)}
      </p>
      <div className="mt-4 divide-y border-y">
        {rows.map((row) => (
          <div key={row.label} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-4">
            <span className="text-sm">{row.label}</span>
            <span className={row.missing ? "text-sm text-muted-foreground" : "font-mono text-sm"}>
              {row.value}
            </span>
          </div>
        ))}
      </div>
      {summary.commission != null && (
        <p className="mt-3 font-mono text-xs text-muted-foreground">
          {ru ? "Комиссия в заполненных карточках" : "Commission on filled deal cards"}:{" "}
          {summary.commission.toLocaleString(ru ? "ru-RU" : "en-GB")}
        </p>
      )}
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        {ru
          ? "Переходы и обращения берём из записей бота. Ноль значит, что за неделю их не было. Охват соцсетей не подключён, поэтому там нет числа."
          : "Visits and enquiries come from bot records. Zero means there were none this week. Social reach is not connected, so that row has no number."}
      </p>
    </section>
  );
}
