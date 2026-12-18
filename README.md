## Live Demo

[View Dashboard](https://relay-service-dashboard.onrender.com)

> **Note:** The application is deployed on Render's free tier.
> The first request after inactivity may take approximately
> 60 seconds while the server starts up.
# Relay — service usage dashboard

A morning check for an operations lead. Start with the weekly signal, inspect the service behind it, then check the daily chart and service table. This is a fixed October 1–30, 2026 snapshot.

## Run locally

Requires Node.js 20+ and npm. Tested with Node 24. No dependencies, install step, credentials, or database.

```sh
npm start
```

Open http://127.0.0.1:3000 and use Ctrl+C to stop. Restart after file changes. Run the six tests with `npm test`.

## What to investigate

Search is the first service I would check. Its error rate rose from 0.84% (Oct 17–23) to 2.70% (Oct 24–30). Requests fell from 1,605,568 to 1,564,182 while failures rose from 13,495 to 42,156. The increase warrants investigation even though the full-period fleet error rate is only 0.38%. These daily summaries cannot establish a cause.

- Use **Inspect search** to isolate its daily trend. Click a table service for the same drill-down.
- Service and inclusive date filters affect the entire dashboard. Date presets end on the last day of the dataset. Search narrows only the table so it can be used to locate a row without changing totals.
- Switch chart metrics and hover or use left/right arrows on the chart. An amber line marks partial totals. Missing days break the line. Data quality always lists the full file's issues.
- Sort by weekly change to find deterioration, or by errors to prioritize absolute impact.

## What the numbers mean

| Metric | Calculation | Decision |
| --- | --- | --- |
| Requests | Sum of reported requests | Did traffic change? |
| Error rate | 100 × total errors / total requests | What fraction failed? |
| Reported cost | Sum of accepted USD values in integer cents | Where is spend concentrated? |

A zero denominator has no rate. Unknown values appear as dashes. Peak p95 is the largest available daily p95 in the selection. A monthly p95 cannot be recovered from daily percentiles alone.

For each service, compare the final seven selected calendar days with the preceding seven. Both weeks must have all seven days and positive total requests. Rank by the difference in unrounded rates, in percentage points. Flag rises of at least 0.10 percentage points. This is an illustrative threshold, not a service-level objective. A short or incomplete comparison shows no estimate. Display rounding can make the difference look off by 0.01 pp.

## Data decisions

The [original assignment file](https://hiring.id8devhub.com/datasets/service-usage.json) is bundled unchanged. The cleaning key is date, normalized service and region. This snapshot has one region per service. We expect one record per service per day.

| Observation | Handling |
| --- | --- |
| Duplicate payments-api on Oct 12 | Count once. |
| Payments-API and payments-api on Oct 19, same region, different values | Prefer the existing lowercase record. Exclude the ambiguous 588,035 requests, 737 errors and $147.03. The label might be wrong. Verify with the source owner before reassigning. |
| Missing web-gateway on Oct 19 | Flag a gap. Do not assume the conflicting row belongs here. |
| Null p95 for media-resize on Oct 5 and auth-api on Oct 15 | Keep other fields. Skip missing latency when taking the peak. |
| Search cost of -$130.28 on Oct 9 | Exclude only the cost pending confirmation of a credit or correction. |

241 raw rows yield 239 accepted records across 240 expected service-days. 238 costs contribute to the reported $16,713.25. The dashboard counts 44,229,319 requests and 167,518 failures. Totals describe the accepted sample and may understate traffic.

## How it works

1. `server.js` reads the bundled JSON and calls `clean()` in `usage.js` once at startup.
2. `GET /api/usage` returns JSON containing `rows`, `services`, `dates` and `issues`. The server serves only known routes and binds to loopback.
3. `public/app.js` fetches the data once and filters it in memory. For 239 records, this keeps interactions instant and avoids extra API requests.
4. `public/metrics.js` contains the pure aggregation and comparison functions shared with the tests. The interface uses native HTML, CSS and SVG.
5. `test/usage.test.js` covers duplicates, region separation, case conflicts, missing fields, weighted rates, incomplete comparisons and snapshot reconciliation.

Built with Codex. I used a separate Python calculation to check the totals and exercised the UI in Chromium. To repeat the main checks manually, inspect search, reset, search for ledger, sort by requests, and select web-gateway for Oct 19 alone. The last case should show missing values. A seven-day range should disable the weekly comparison.

## One improvement

Use stable service IDs and a source-provided correction log. That would let us resolve the Oct 19 conflict without relying on capitalization. This implementation assumes a trusted, fixed JSON schema. It is not a general file upload service.
