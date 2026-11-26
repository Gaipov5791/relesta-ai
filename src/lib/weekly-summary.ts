export type WeekLead = {
  created_at: string;
  phone: string | null;
  source_cta: string | null;
  telegram_user_id: number | null;
  source_post_id: string | null;
  country_code: string | null;
};

export type WeekDeal = {
  created_at: string;
  fee_amount: number | null;
  country_code: string | null;
};

export type WeekSummary = {
  start: Date;
  end: Date;
  visits: number;
  enquiries: number;
  deals: number | null;
  commission: number | null;
  socialReach: null;
};

export function weekBounds(now: Date) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return { start, end };
}

function inside(iso: string, start: Date, end: Date) {
  const time = new Date(iso).getTime();
  return Number.isFinite(time) && time >= start.getTime() && time < end.getTime();
}

export function weeklySummary(
  leads: WeekLead[],
  deals: WeekDeal[] | null,
  now = new Date(),
  country: string | null = null,
): WeekSummary {
  const { start, end } = weekBounds(now);
  const countryOk = (code: string | null) => !country || country === "all" || code === country;
  const visits = leads.filter(
    (lead) =>
      inside(lead.created_at, start, end) &&
      countryOk(lead.country_code) &&
      (lead.telegram_user_id != null || lead.source_post_id != null),
  );
  const enquiries = visits.filter((lead) => Boolean(lead.phone) || Boolean(lead.source_cta));
  if (!deals) {
    return {
      start,
      end,
      visits: visits.length,
      enquiries: enquiries.length,
      deals: null,
      commission: null,
      socialReach: null,
    };
  }
  const weekDeals = deals.filter(
    (deal) => inside(deal.created_at, start, end) && countryOk(deal.country_code),
  );
  const recorded = weekDeals.filter((deal) => deal.fee_amount != null);
  return {
    start,
    end,
    visits: visits.length,
    enquiries: enquiries.length,
    deals: weekDeals.length,
    commission: recorded.length
      ? recorded.reduce((sum, deal) => sum + Number(deal.fee_amount), 0)
      : null,
    socialReach: null,
  };
}
