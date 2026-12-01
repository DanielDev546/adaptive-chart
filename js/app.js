import { sampleBankData, parseCSV } from "./data.js";
import { analyseDataset } from "./analyzer.js";
import { recommend, chartData, chartInfo, contextOf } from "./recommender.js";
import { recordEvent, behaviourSignals } from "./behavior.js";
import { storage } from "./storage.js";

let rows = storage.get("dataset", sampleBankData);
let profile = storage.get("profile", {
  name: "",
  level: "beginner",
  preference: "simple",
  confidence: 3,
});
let events = storage.get("events", []);
let currentChart = null;
let chart = null;
let a = null; // current dataset analysis
let list = []; // current ranked recommendations

const $ = (id) => document.getElementById(id);
const save = () => {
  storage.set("dataset", rows);
  storage.set("profile", profile);
  storage.set("events", events);
};
const SAMPLE_NAME = "Bank transactions — sample dataset";

function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2400);
}
function escapeHTML(v) {
  return String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
}
const nameOf = (key) => chartInfo[key]?.label || key;

// Recompute analysis + ranking. Call after dataset, profile or feedback changes.
function refresh() {
  a = analyseDataset(rows);
  list = recommend(profile, a, events);
  if (!currentChart || !list.some((r) => r.key === currentChart))
    currentChart = list[0].key;
}

// Log one interaction with full context (needed for acceptance / switch-rate analysis).
function log(type, chartKey, extra = {}) {
  const rank = list.findIndex((r) => r.key === chartKey) + 1;
  events = recordEvent(events, {
    type,
    chart: chartKey,
    kind: contextOf(a),
    rank,
    dataset: $("datasetName").textContent,
    ...extra,
  });
  save();
}

function renderProfile() {
  $("userName").value = profile.name || "";
  $("level").value = profile.level;
  $("preference").value = profile.preference;
  $("confidence").value = profile.confidence;
  $("confidenceValue").textContent = `${profile.confidence} / 5`;
  $("sideName").textContent = profile.name || "Your profile";
  $("sideLevel").textContent =
    `${profile.level[0].toUpperCase() + profile.level.slice(1)} learner`;
  $("avatarInitial").textContent = (profile.name || "U")
    .charAt(0)
    .toUpperCase();
  $("greeting").textContent = profile.name
    ? `Good day, ${profile.name}. Let's explore your data.`
    : "Good day. Let's explore your data.";
}

function renderDataset() {
  $("recordCount").textContent = a.rows.toLocaleString();
  $("datasetSummary").textContent = a.summary;
  $("tableHead").innerHTML =
    `<tr>${a.columns.map((c) => `<th>${escapeHTML(c)}</th>`).join("")}</tr>`;
  $("tableBody").innerHTML = rows
    .slice(0, 5)
    .map(
      (r) =>
        `<tr>${a.columns.map((c) => `<td>${escapeHTML(r[c])}</td>`).join("")}</tr>`,
    )
    .join("");
  $("datasetMeta").textContent =
    `${rows.length} records · ${a.columns.length} columns · Automatically analysed`;
}

function activityLabel(e) {
  const n = nameOf(e.chart);
  if (e.type === "rating") return `Rated ${n} ${e.rating}/5`;
  if (e.type === "accept") return `Accepted ${n}`;
  if (e.type === "dismiss") return `Dismissed ${n}`;
  return `Viewed ${n}`;
}

function renderBehaviour() {
  const b = behaviourSignals(events, contextOf(a));
  $("interactionCount").textContent = events.length;
  $("viewsMetric").textContent = b.views;
  $("ratingsMetric").textContent = b.feedback;
  $("positiveMetric").textContent = b.feedback
    ? `${Math.round((b.positive / b.feedback) * 100)}%`
    : "—";
  $("activityList").innerHTML = events.length
    ? events
        .slice(0, 5)
        .map(
          (e) =>
            `<div class="activity-entry"><span>${escapeHTML(activityLabel(e))}</span><small>${new Date(e.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</small></div>`,
        )
        .join("")
    : `<div class="empty-state">Your chart interactions will appear here.</div>`;
}

function renderRecommendations() {
  $("chartCount").textContent = list.length;
  $("topMatch").textContent = list[0]?.label || "—";
  $("chartSelector").innerHTML = list
    .map((r) => `<option value="${r.key}">${r.label}</option>`)
    .join("");
  $("chartSelector").value = currentChart;

  const box = $("recommendationList");
  if (!box) {
    console.warn("Missing #recommendationList in index.html");
    return;
  }

  const w = list[0]?.weight ?? 0;
  const note = $("weightNote");
  if (note) {
    note.textContent = list[0].evidence
      ? `Learning from ${list[0].evidence} feedback event(s) on this data type: ${Math.round(w * 100)}% behaviour, ${Math.round((1 - w) * 100)}% rules.`
      : "No feedback yet on this data type: recommendations use rules only. Rate a chart to start adapting.";
  }

  box.innerHTML = list
    .map(
      (r, i) => `
    <article class="recommendation-card ${r.key === currentChart ? "selected" : ""}" data-chart="${r.key}" tabindex="0" role="button" aria-label="Preview ${r.label}">
      <div class="chart-symbol">${r.icon}</div>
      <div><div class="rec-title">${i === 0 ? "★ " : ""}${r.label}</div><div class="rec-reason">${escapeHTML(r.reason)}</div></div>
      <div class="score">${r.score}%<small>MATCH</small></div>
    </article>`,
    )
    .join("");

  box.querySelectorAll(".recommendation-card").forEach((el) => {
    const choose = () => selectChart(el.dataset.chart);
    el.addEventListener("click", choose);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        choose();
      }
    });
  });
}

function drawChart() {
  const data = chartData(rows, a, currentChart);
  const type = currentChart;
  const scatter = type === "scatter";
  const circular = type === "pie";
  if (chart) chart.destroy();
  chart = new Chart($("previewChart").getContext("2d"), {
    type,
    data: {
      labels: data.labels,
      datasets: [
        {
          label: data.label,
          data: scatter ? data.points : data.values,
          backgroundColor:
            type === "line"
              ? "rgba(22,118,78,.12)"
              : scatter
                ? "#16764e"
                : [
                    "#16764e",
                    "#74b98b",
                    "#b9dfbf",
                    "#d9edda",
                    "#9bc7a6",
                    "#d1e5d4",
                    "#4c956c",
                  ],
          borderColor: type === "line" ? "#16764e" : "#fff",
          borderWidth: type === "line" ? 2 : 1,
          fill: type === "line",
          tension: 0.35,
          pointRadius: type === "line" || scatter ? 3 : 0,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: circular,
          position: "bottom",
          labels: { boxWidth: 8, font: { size: 9 }, color: "#718079" },
        },
        tooltip: { enabled: true },
      },
      scales: circular
        ? {}
        : {
            x: {
              type: scatter ? "linear" : "category",
              title: { display: scatter, text: data.xLabel || "X" },
              grid: { display: false },
              ticks: { color: "#87958c", font: { size: 9 } },
            },
            y: {
              beginAtZero: true,
              title: { display: scatter, text: data.label || "Y" },
              grid: { color: "#edf1ed" },
              ticks: { color: "#87958c", font: { size: 9 } },
            },
          },
    },
  });
  const rec = list.find((r) => r.key === currentChart);
  $("previewTitle").textContent = `${rec?.label || "Chart"} preview`;
  $("chartCaption").textContent =
    `${rec?.reason || "Visualisation preview"} · Based on ${a.rows} dataset records.`;
}

// Views are exposure only (they never change scores), so the list order stays stable.
function selectChart(key) {
  if (key !== currentChart) {
    currentChart = key;
    log("view", key);
    renderBehaviour();
  }
  renderRecommendations();
  drawChart();
}

// Explicit feedback changes scores, so re-rank afterwards.
function feedback(type, rating) {
  log(type, currentChart, rating ? { rating } : {});
  refresh();
  renderBehaviour();
  renderRecommendations();
  drawChart();
  const msg =
    type === "rating"
      ? `Rated ${nameOf(currentChart)} ${rating}/5.`
      : type === "accept"
        ? `Accepted ${nameOf(currentChart)}.`
        : `Dismissed ${nameOf(currentChart)}.`;
  toast(`${msg} Recommendations updated.`);
}

function render() {
  refresh();
  renderProfile();
  renderDataset();
  renderBehaviour();
  renderRecommendations();
  drawChart();
}

$("profileForm").addEventListener("submit", (e) => {
  e.preventDefault();
  profile = {
    name: $("userName").value.trim(),
    level: $("level").value,
    preference: $("preference").value,
    confidence: Number($("confidence").value),
  };
  save();
  render();
  toast("Learning profile saved. Recommendations updated.");
});
$("confidence").addEventListener(
  "input",
  (e) => ($("confidenceValue").textContent = `${e.target.value} / 5`),
);
$("chartSelector").addEventListener("change", (e) =>
  selectChart(e.target.value),
);
$("profileJump").addEventListener("click", () =>
  $("profile").scrollIntoView({ behavior: "smooth" }),
);

$("csvUpload").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const parsed = parseCSV(await file.text());
    if (!parsed.length) throw new Error("No data rows found.");
    rows = parsed;
    $("datasetName").textContent = file.name;
    currentChart = null;
    save();
    render();
    toast(`Loaded ${rows.length} records from CSV.`);
  } catch (err) {
    toast(err.message || "Could not read this CSV.");
  }
  e.target.value = "";
});
$("restoreSample").addEventListener("click", () => {
  rows = sampleBankData;
  $("datasetName").textContent = SAMPLE_NAME;
  currentChart = null;
  save();
  render();
  toast("Sample bank dataset restored.");
});

// Feedback controls (need the HTML snippet from the notes)
$("acceptBtn")?.addEventListener("click", () => feedback("accept"));
$("dismissBtn")?.addEventListener("click", () => feedback("dismiss"));
document
  .querySelectorAll("[data-rate]")
  .forEach((b) =>
    b.addEventListener("click", () =>
      feedback("rating", Number(b.dataset.rate)),
    ),
  );

// TEMPORARY: random feedback on a random chart. Replace with the seeded persona simulator.
$("simulateBtn").addEventListener("click", () => {
  const pick = list[Math.floor(Math.random() * list.length)].key;
  const rating = 1 + Math.floor(Math.random() * 5);
  currentChart = pick;
  feedback("rating", rating);
});

$("resetBtn").addEventListener("click", () => {
  if (!confirm("Reset profile, dataset and interaction history?")) return;
  storage.clear();
  rows = sampleBankData;
  profile = {
    name: "",
    level: "beginner",
    preference: "simple",
    confidence: 3,
  };
  events = [];
  currentChart = null;
  $("datasetName").textContent = SAMPLE_NAME;
  render();
  toast("Demo reset.");
});

render();
