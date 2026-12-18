import { summarize, compareWeeks } from "./metrics.js";

const $ = (id) => document.getElementById(id);
const paths = {
  layers: "M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5",
  calendar: "M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4",
  search: "M17 17l5 5 M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0",
  pulse: "M2 12h5l3-9 4 18 3-9h5",
  error: "M12 8v5 M12 16v.1 M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0",
  money: "M12 2v20 M17 7c-2-4-11-3-10 2 1 4 10 2 10 7 0 4-8 5-11 1",
  trend: "M2 18l7-7 4 4 9-10 M15 5h7v7",
  server: "M3 4h18v6H3z M3 14h18v6H3z M7 7h1 M7 17h1",
};
const icon = (key) =>
  `<svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[key]}"/></svg>`;
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
const number = (n) => n.toLocaleString("en-US");
const percent = (n) => n.toFixed(2) + "%";
const dollars = (n) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const date = (d) =>
  new Date(d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
const metrics = {
  requests: ["Total requests", "Requests", "pulse", "#584be4", number],
  rate: ["Error rate", "Error rate", "error", "#dc5845", percent],
  cost: ["Reported cost", "Cost", "money", "#099a83", dollars],
};
const format = (key, n) => (n == null ? "—" : metrics[key][4](n));
let data,
  start,
  end,
  series,
  metric = "rate",
  sort = "change",
  direction = -1;

function render() {
  const service = $("service").value;
  const dates = data.dates.filter((d) => d >= start && d <= end);
  const rows = data.rows.filter(
    (r) => dates.includes(r.date) && (!service || service === r.service),
  );
  const names = service ? [service] : data.services;
  const total = summarize(rows);
  const expected = dates.length * names.length;
  const costs = rows.filter((r) => r.cost_usd != null).length;
  const groups = names.map((name) => {
    const part = rows.filter((r) => r.service === name);
    const weeks = compareWeeks(part, dates);
    return { name, ...summarize(part), weeks, change: weeks?.change ?? null };
  });
  series = dates.map((day) => {
    const part = rows.filter((r) => r.date === day);
    return {
      day,
      partial: part.length < names.length,
      missingCost: part.some((r) => r.cost_usd == null),
      ...summarize(part),
    };
  });
  $("subtitle").textContent =
    (service || names.length + " services") +
    " · " +
    dates.length +
    (dates.length === 1 ? " day" : " days") +
    " · " +
    rows.length +
    "/" +
    expected +
    " records available";
  $("period").textContent =
    date(start) +
    (start === end ? "" : " – " + date(end)) +
    ", " +
    end.slice(0, 4);
  $("reset").hidden =
    !service && dates.length === data.dates.length && !$("search").value;
  const notes = {
    requests: total.days
      ? number(Math.round(total.requests / total.days)) + " avg / reported day"
      : "No traffic data",
    rate:
      total.errors == null
        ? "No error data"
        : number(total.errors) + " failed requests",
    cost: costs + " of " + expected + " costs reported",
  };
  $("cards").innerHTML = Object.entries(metrics)
    .map(
      ([key, [label, , symbol, color]]) =>
        `<article class="card"><div class="caption"><span class="badge" style="--color:${color}">${icon(symbol)}</span>${label}</div>
    <strong>${format(key, total[key])}</strong><div class="muted">${notes[key]}</div>${graph(key, 112, 50, true)}</article>`,
    )
    .join("");
  showChart();
  insight(groups, dates);
  table(groups, dates.length);
  $("search").oninput = () => {
    table(groups, dates.length);
    $("reset").hidden =
      !service && dates.length === data.dates.length && !$("search").value;
  };
}

function graph(key, w, h, mini) {
  const values = series.map((r) => r[key]);
  const known = values.filter((v) => v != null);
  if (!known.length)
    return mini ? "" : "<p>No reported values for this selection.</p>";
  const color = mini ? metrics[key][3] : "#584be4";
  const left = mini ? 2 : 56,
    right = mini ? 2 : 23,
    bottom = h - (mini ? 2 : 29);
  const high = Math.max(...known) || 1;
  const low = mini ? Math.min(...known) * 0.98 : 0;
  const scale = 10 ** Math.floor(Math.log10(high));
  const max = mini ? high : (Math.ceil((high / scale) * 2) * scale) / 2;
  const x = (i) =>
    left +
    (w - left - right) * (values.length === 1 ? 0.5 : i / (values.length - 1));
  const y = (v) =>
    bottom - ((bottom - (mini ? 3 : 12)) * (v - low)) / (max - low);
  const id = mini ? key : "main";
  let html = `<svg class="${mini ? "spark" : ""}" viewBox="0 0 ${w} ${h}" aria-hidden="true">
    <defs><linearGradient id="${id}Fill" x2="0" y2="1">
    <stop stop-color="${color}" stop-opacity=".2"/><stop offset="1" stop-color="${color}" stop-opacity=".01"/></linearGradient></defs>`;
  if (!mini) {
    for (let i = 0; i <= 4; i++) {
      const v = (max * i) / 4;
      const label =
        key === "rate"
          ? +v.toFixed(3) + "%"
          : (key === "cost" ? "$" : "") +
            Intl.NumberFormat("en", {
              notation: "compact",
              maximumFractionDigits: 2,
            }).format(v);
      html += `<path d="M${left} ${y(v)}H${w - right}" stroke="#dfe2ed" stroke-dasharray="4 4"/>
      <text x="${left - 9}" y="${y(v) + 4}" text-anchor="end">${label}</text>`;
    }
    const ticks = Math.min(values.length, Math.max(2, Math.floor(w / 83)));
    for (let i = 0; i < ticks; i++) {
      const index = Math.round(
        (i * (values.length - 1)) / Math.max(1, ticks - 1),
      );
      html += `<text x="${x(index)}" y="${h - 5}" text-anchor="middle">${date(series[index].day)}</text>`;
    }
  }
  if (!mini)
    series.forEach((row, i) => {
      if (values[i] != null && incomplete(row))
        html += `<path d="M${x(i)} 10V${bottom}" stroke="#d99320" stroke-dasharray="3 4"/>`;
    });
  // End the path at a missing value so the chart never interpolates a gap.
  for (let i = 0; i < values.length; i++) {
    if (values[i] == null) continue;
    const first = i;
    let line = `M${x(i)} ${y(values[i])}`;
    while (values[i + 1] != null) {
      i++;
      line += ` L${x(i)} ${y(values[i])}`;
    }
    html += `<path d="${line} V${bottom} H${x(first)} Z" fill="url(#${id}Fill)"/>
    <path d="${line}" stroke="${color}" fill="none" stroke-width="${mini ? 2 : 2.8}" stroke-linejoin="round" stroke-linecap="round"/>`;
    if (!mini || i === first)
      html += `<circle cx="${x(i)}" cy="${y(values[i])}" r="4.5" fill="${color}" stroke="white" stroke-width="1.5"/>`;
  }
  if (!mini)
    html += '<path id="cursor" stroke="#7970dd" stroke-dasharray="3 3"/>';
  return html + "</svg>";
}

function incomplete(row) {
  return row.partial || (metric === "cost" && row.missingCost);
}

function showChart() {
  $("tabs").innerHTML = Object.keys(metrics)
    .map(
      (k) =>
        `<button aria-pressed="${metric === k}" data-key="${k}">${metrics[k][1]}</button>`,
    )
    .join("");
  const box = $("chart");
  box.innerHTML =
    graph(metric, box.clientWidth, box.clientHeight, false) +
    '<div hidden class="tip" role="status"></div>';
  $("foot").textContent = {
    rate: "Daily errors ÷ daily requests · Weighted by traffic",
    cost: "Daily spend in USD · Unknown costs excluded",
    requests: "Daily requests · Reported traffic only",
  }[metric];
  if (series.some((row) => incomplete(row) && row[metric] != null))
    $("foot").textContent += " · Amber line = partial day";
  const tip = box.querySelector(".tip");
  let index = series.length - 1;
  const span = box.clientWidth - 79;
  function inspect(i) {
    index = Math.min(series.length - 1, Math.max(0, i));
    const row = series[index];
    const pos =
      56 + span * (series.length === 1 ? 0.5 : index / (series.length - 1));
    $("cursor")?.setAttribute("d", `M${pos} 10V${box.clientHeight - 29}`);
    tip.hidden = false;
    tip.textContent =
      date(row.day) +
      " · " +
      format(metric, row[metric]) +
      (incomplete(row) && row[metric] != null ? " (partial)" : "");
    tip.style.left =
      Math.max(0, Math.min(pos - 60, box.clientWidth - tip.offsetWidth)) + "px";
  }
  box.onpointermove = (e) =>
    inspect(
      Math.round(
        ((e.clientX - box.getBoundingClientRect().left - 56) / span) *
          (series.length - 1),
      ),
    );
  box.onkeydown = (e) => {
    if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      inspect(index + (e.key === "ArrowLeft" ? -1 : 1));
    }
  };
  box.onblur = box.onpointerleave = () => {
    tip.hidden = true;
    $("cursor")?.removeAttribute("d");
  };
}

function insight(groups, dates) {
  const top = groups
    .filter((g) => g.weeks)
    .sort((a, b) => b.change - a.change)[0];
  const panel = $("insight");
  panel.innerHTML = `<div class="caption">${icon("trend")} WEEKLY SIGNAL</div>`;
  if (!top) {
    panel.innerHTML +=
      "<h2>Comparison unavailable</h2><p>Choose at least 14 days with two complete weeks of traffic for a service.</p>";
    return;
  }
  const { recent, prior } = top.weeks;
  const title =
    top.change >= 0.1
      ? "Errors rising on " + top.name
      : groups.length === 1
        ? top.name + " this week"
        : "No major increase";
  const text =
    Math.abs(top.change) < 0.005
      ? "was steady"
      : (top.change > 0 ? "rose " : "fell ") +
        Math.abs(top.change).toFixed(2) +
        " percentage points";
  const bar = (
    w,
    offset,
    color,
  ) => `<div class="row"><span>${date(dates.at(offset))} – ${date(dates.at(offset + 6))}</span><b>${percent(w.rate)}</b></div>
    <div class="track"><div style="width:${(100 * w.rate) / (Math.max(recent.rate, prior.rate) || 1)}%;background:${color}"></div></div>`;
  panel.innerHTML += `<h2>${title}</h2><p>The error rate for <b>${top.name}</b> ${text} in the last 7 days versus the previous 7.</p>
    <div class="compare">${bar(prior, -14, "#aca7ed")}${bar(recent, -7, "#574be4")}</div>
    <button id="inspect">${groups.length === 1 ? "View all services" : "Inspect " + top.name} →</button>`;
  $("inspect").onclick = () =>
    focusService(groups.length === 1 ? "" : top.name);
}

function focusService(name) {
  $("service").value = name;
  $("search").value = "";
  metric = "rate";
  render();
  window.scrollTo(0, 0);
}

function table(groups, days) {
  const columns = {
    name: "Service",
    requests: "Requests",
    errors: "Errors",
    rate: "Error rate",
    change: "7d change",
    worst: "Peak p95",
    cost: "Cost",
  };
  $("columns").innerHTML = Object.entries(columns)
    .map(
      ([k, title]) =>
        `<th ${sort === k ? 'aria-sort="' + (direction === 1 ? "ascending" : "descending") + '"' : ""}><button data-column="${k}">${title} ${sort === k ? (direction === 1 ? "↑" : "↓") : ""}</button></th>`,
    )
    .join("");
  const visible = groups.filter((g) =>
    g.name.includes($("search").value.toLowerCase().trim()),
  );
  visible.sort((a, b) => {
    if (a[sort] == null || b[sort] == null)
      return Number(a[sort] == null) - Number(b[sort] == null);
    return (
      direction *
      (sort === "name" ? a.name.localeCompare(b.name) : a[sort] - b[sort])
    );
  });
  $("matches").textContent = visible.length;
  const colors = [
    "#6b54d9",
    "#437aca",
    "#c47417",
    "#188777",
    "#a54592",
    "#525ebe",
    "#007d95",
    "#b74552",
  ];
  document.querySelector("tbody").innerHTML =
    visible
      .map((g) => {
        const delta =
          g.change == null
            ? "—"
            : Math.abs(g.change) < 0.005
              ? "0.00 pp"
              : `<span class="${g.change > 0 ? "up" : "down"}">${g.change > 0 ? "↑" : "↓"} ${Math.abs(g.change).toFixed(2)} pp</span>`;
        return `<tr><td><button class="name" data-service="${g.name}"><span class="badge" style="--color:${colors[data.services.indexOf(g.name)]}">${icon(g.name === "search" ? "search" : "server")}</span>${g.name}
      ${g.days < days ? "<small>" + g.days + "/" + days + " days</small>" : ""}</button></td>
      <td>${format("requests", g.requests)}</td><td>${g.errors == null ? "—" : number(g.errors)}</td>
      <td>${format("rate", g.rate)}</td><td>${delta}</td><td>${g.worst == null ? "—" : number(g.worst) + " ms"}</td><td>${format("cost", g.cost)}</td></tr>`;
      })
      .join("") ||
    '<tr><td colspan="7">No matching service. Clear the search or change the service filter.</td></tr>';
  $("columns")
    .querySelectorAll("button")
    .forEach(
      (btn) =>
        (btn.onclick = () => {
          const key = btn.dataset.column;
          direction = key === sort ? -direction : key === "name" ? 1 : -1;
          sort = key;
          table(groups, days);
          $("columns").querySelector("[aria-sort] button").focus();
        }),
    );
  document
    .querySelectorAll(".name")
    .forEach((btn) => (btn.onclick = () => focusService(btn.dataset.service)));
}

async function init() {
  const response = await fetch("/api/usage");
  if (!response.ok) throw Error("Usage unavailable");
  data = await response.json();
  start = data.dates[0];
  end = data.dates.at(-1);
  data.services.forEach((s) => $("service").add(new Option(s, s)));
  $("service").onchange = () => {
    $("search").value = "";
    render();
  };
  $("quality").disabled = false;
  $("count").textContent = data.issues.length;
  $("issues").innerHTML = data.issues
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(
      (i) => `<div><b>${date(i.date)} · ${i.service}</b><br>${i.message}</div>`,
    )
    .join("");
  $("quality").onclick = () => $("notes").showModal();
  document
    .querySelectorAll(".close")
    .forEach((b) => (b.onclick = () => b.closest("dialog").close()));
  for (const input of [$("from"), $("to")]) {
    input.min = start;
    input.max = end;
    input.oninput = () => $("to").setCustomValidity("");
  }
  $("range").onclick = () => {
    $("from").value = start;
    $("to").value = end;
    $("to").setCustomValidity("");
    $("picker").showModal();
  };
  document.querySelectorAll("[data-days]").forEach(
    (b) =>
      (b.onclick = () => {
        $("from").value =
          data.dates.at(-Number(b.dataset.days)) || data.dates[0];
        $("to").value = data.dates.at(-1);
        $("to").setCustomValidity("");
      }),
  );
  $("dates").onsubmit = (e) => {
    e.preventDefault();
    if ($("from").value > $("to").value) {
      $("to").setCustomValidity("End date must be on or after the start date.");
      return $("to").reportValidity();
    }
    start = $("from").value;
    end = $("to").value;
    $("picker").close();
    render();
  };
  $("reset").onclick = () => {
    start = data.dates[0];
    end = data.dates.at(-1);
    focusService("");
  };
  $("tabs").onclick = (e) => {
    if (!e.target.dataset.key) return;
    metric = e.target.dataset.key;
    showChart();
    $("tabs").querySelector("[aria-pressed=true]").focus();
  };
  $("dashboard").hidden = false;
  render();
  $("loading").hidden = true;
  window.addEventListener("resize", showChart);
}
init().catch((error) => {
  console.error(error);
  $("dashboard").hidden = true;
  $("loading").textContent =
    "Could not load usage. Check that the server is running and reload.";
});
