export function summarize(rows) {
  const sum = (field) => rows.reduce((total, r) => total + r[field], 0);
  const requests = sum("requests");
  const errors = sum("errors");
  const costs = rows.filter((r) => r.cost_usd != null);
  const cents = costs.reduce((n, r) => n + Math.round(r.cost_usd * 100), 0);
  const latency = rows.map((r) => r.p95_ms).filter((value) => value != null);
  return {
    requests: rows.length ? requests : null,
    errors: rows.length ? errors : null,
    rate: requests ? (100 * errors) / requests : null,
    cost: costs.length ? cents / 100 : null,
    worst: latency.length ? Math.max(...latency) : null,
    days: new Set(rows.map((r) => r.date)).size,
  };
}

// Only compare two complete weeks inside the chosen range.
export function compareWeeks(rows, dates) {
  if (dates.length < 14) return null;
  const week = (days) => summarize(rows.filter((r) => days.includes(r.date)));
  const recent = week(dates.slice(-7));
  const prior = week(dates.slice(-14, -7));
  if ([prior, recent].some((w) => w.days !== 7 || w.rate == null)) return null;
  return { recent, prior, change: recent.rate - prior.rate };
}
