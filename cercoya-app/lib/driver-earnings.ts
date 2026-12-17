export type EarningsDay = { day: string; trips: number; gross_cents: number; commission_cents: number; net_cents: number };
export type PayoutRow = { trip_id: string; amount_cents: number; status: string; created_at: string };

export function formatEuro(cents: number, locale: string) {
  return new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" }).format((Number.isFinite(cents) ? cents : 0) / 100);
}

export function summarizeEarnings(rows: EarningsDay[], todayIso: string) {
  const sum = (items: EarningsDay[]) => items.reduce((total, row) => ({
    trips: total.trips + row.trips,
    gross: total.gross + row.gross_cents,
    commission: total.commission + row.commission_cents,
    net: total.net + row.net_cents,
  }), { trips: 0, gross: 0, commission: 0, net: 0 });
  const today = new Date(todayIso + "T00:00:00Z").getTime();
  const within = (days: number) => rows.filter((row) => {
    const age = Math.round((today - new Date(row.day + "T00:00:00Z").getTime()) / 86_400_000);
    return age >= 0 && age < days;
  });
  return { today: sum(within(1)), week: sum(within(7)), month: sum(within(30)) };
}

export function payoutTotals(rows: PayoutRow[]) {
  const total = (status: string) => rows.filter((row) => row.status === status).reduce((sum, row) => sum + row.amount_cents, 0);
  return { awaitingRating: total("awaiting_rating"), released: total("released"), paid: total("paid") };
}
