import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { clean } from "../usage.js";
import { summarize, compareWeeks } from "../public/metrics.js";

const sample = {
  date: "2026-10-01",
  service: "alpha",
  region: "r1",
  requests: 100,
  errors: 4,
  p95_ms: 50,
  cost_usd: 1.22,
};

test("duplicates disappear but different regions stay separate", () => {
  const result = clean([sample, { ...sample }, { ...sample, region: "r2" }]);
  assert.equal(result.rows.length, 2);
  assert.equal(result.issues.length, 1);
});

test("case conflict prefers the canonical record regardless of order", () => {
  const other = { ...sample, service: "Alpha", requests: 900 };
  for (const rows of [
    [other, sample],
    [sample, other],
  ])
    assert.deepEqual(clean(rows).rows, [sample]);
  assert.deepEqual(clean([other]).services, ["alpha"]);
});

test("bad cost and missing latency leave traffic intact", () => {
  const { rows } = clean([{ ...sample, cost_usd: -20, p95_ms: null }]);
  assert.deepEqual(summarize(rows), {
    requests: 100,
    errors: 4,
    rate: 4,
    cost: null,
    worst: null,
    days: 1,
  });
});

test("traffic determines the weight. A missing denominator has no rate", () => {
  assert.equal(
    summarize([sample, { ...sample, requests: 900, errors: 6 }]).rate,
    1,
  );
  assert.equal(summarize([{ ...sample, requests: 0, errors: 0 }]).rate, null);
  assert.equal(summarize([]).requests, null);
});

test("only compare two complete weeks and use percentage points", () => {
  const rows = Array.from({ length: 14 }, (_, i) => ({
    ...sample,
    date: "2026-10-" + String(i + 1).padStart(2, "0"),
    errors: i < 7 ? 1 : 3,
  }));
  const dates = rows.map((r) => r.date);
  assert.equal(compareWeeks(rows, dates).change, 2);
  assert.equal(compareWeeks(rows.slice(1), dates), null);
  assert.equal(compareWeeks(rows, dates.slice(1)), null);
});

test("October snapshot reconciles with an independent raw file calculation", () => {
  const input = JSON.parse(
    readFileSync(new URL("../data/service-usage.json", import.meta.url)),
  );
  const { rows, services, dates, issues } = clean(input);
  assert.deepEqual(
    [input.length, rows.length, services.length, dates.length, issues.length],
    [241, 239, 8, 30, 6],
  );
  const total = summarize(rows);
  assert.deepEqual(
    [total.requests, total.errors, total.cost],
    [44229319, 167518, 16713.25],
  );
  const search = compareWeeks(
    rows.filter((r) => r.service === "search"),
    dates,
  );
  assert.deepEqual([search.prior.errors, search.recent.errors], [13495, 42156]);
});
