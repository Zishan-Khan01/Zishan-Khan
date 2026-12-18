const key = (r) => [r.date, r.service.toLowerCase().trim(), r.region].join("|");

export function clean(input) {
  const issues = [];
  const seen = new Map();
  // Prefer canonical lowercase labels when a mixed-case row collides.
  const canonical = input.filter(
    (r) => r.service === r.service.trim().toLowerCase(),
  );
  const keys = new Set(canonical.map(key));
  for (const original of input) {
    const row = { ...original, service: original.service.trim().toLowerCase() };
    const id = key(row);
    const note = (message) =>
      issues.push({ date: row.date, service: original.service, message });
    if (original.service !== row.service && keys.has(id)) {
      note(
        "Conflicting label. Excluded this row and kept the lowercase record. No service inferred.",
      );
      continue;
    }
    if (seen.has(id)) {
      const same = Object.keys(row).every((k) => row[k] === seen.get(id)[k]);
      note(
        same
          ? "Exact duplicate removed."
          : "Conflicting record excluded. First record retained.",
      );
      continue;
    }
    if (row.cost_usd < 0) {
      note(
        "Negative cost ($" +
          row.cost_usd +
          ") excluded from spend. Traffic retained.",
      );
      row.cost_usd = null;
    }
    if (row.p95_ms == null)
      note("Missing latency left unknown. Other metrics retained.");
    seen.set(id, row);
  }
  const rows = [...seen.values()].sort((a, b) => a.date.localeCompare(b.date));
  const services = [...new Set(rows.map((r) => r.service))].sort();
  const dates = [];
  for (
    let d = Date.parse(rows[0].date);
    d <= Date.parse(rows.at(-1).date);
    d += 86400000
  ) {
    const date = new Date(d).toISOString().slice(0, 10);
    dates.push(date);
    for (const service of services) {
      if (!rows.some((r) => r.date === date && r.service === service))
        issues.push({
          date,
          service,
          message: "No record. Shown as a gap, never filled with zeros.",
        });
    }
  }
  return { rows, services, dates, issues };
}
