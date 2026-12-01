import { sampleBankData, parseCSV } from "./data.js";
import { analyseDataset } from "./analyzer.js";
import { chartData, chartInfo, contextOf } from "./recommender.js";
import { recordEvent, behaviourSignals } from "./behavior.js";
import { storage } from "./storage.js";
import {
  getChartAssessment,
  submitChartAssessment,
  updateRecommendations,
} from "./learning.js";

let rows = storage.get("dataset", sampleBankData);

let profile = storage.get("profile", {
  name: "",
  education: "undergraduate",
  field: "computer-science",
  objective: "",
  learningMode: "visual",
  challenges: [],
  level: "beginner",
  preference: "simple",
  confidence: 3,
});

let events = storage.get("events", []);
let currentChart = null;
let chart = null;
let a = null;
let list = [];

let assessmentQuestions = [];
let assessmentChart = null;

const $ = (id) => document.getElementById(id);
const SAMPLE_NAME = "Bank transactions — sample dataset";

const save = () => {
  storage.set("dataset", rows);
  storage.set("profile", profile);
  storage.set("events", events);
};

function toast(message) {
  const el = $("toast");
  if (!el) return;

  el.textContent = message;
  el.classList.add("show");

  setTimeout(() => el.classList.remove("show"), 2400);
}

function escapeHTML(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character],
  );
}

const nameOf = (key) => chartInfo[key]?.label || key;

// --------------------------------------------------
// DATA ANALYSIS AND RECOMMENDATIONS
// --------------------------------------------------

function refresh() {
  a = analyseDataset(rows);

  list = updateRecommendations(profile, a, events);

  if (!Array.isArray(list)) list = [];

  if (!list.some((recommendation) => recommendation.key === currentChart)) {
    currentChart = list[0]?.key || null;
  }
}

function log(type, chartKey, extra = {}) {
  if (!chartKey || !a) return;

  const rank =
    list.findIndex((recommendation) => recommendation.key === chartKey) + 1;

  events = recordEvent(events, {
    type,
    chart: chartKey,
    kind: contextOf(a),
    rank,
    dataset: $("datasetName")?.textContent || SAMPLE_NAME,
    ...extra,
  });

  save();
}

// --------------------------------------------------
// LEARNER PROFILE
// --------------------------------------------------

function renderProfile() {
  $("userName").value = profile.name || "";

  $("level").value = profile.level || "beginner";
  $("preference").value = profile.preference || "simple";
  $("confidence").value = profile.confidence ?? 3;

  $("confidenceValue").textContent = `${profile.confidence ?? 3} / 5`;

  // Additional profile fields already present in index.html.
  if ($("education")) {
    $("education").value = profile.education || "undergraduate";
  }

  if ($("field")) {
    $("field").value = profile.field || "computer-science";
  }

  if ($("learningGoal")) {
    $("learningGoal").value = profile.objective || "";
  }

  if ($("learningMode")) {
    $("learningMode").value = profile.learningMode || "visual";
  }

  document.querySelectorAll('input[name="challenge"]').forEach((checkbox) => {
    checkbox.checked = (profile.challenges || []).includes(checkbox.value);
  });

  $("sideName").textContent = profile.name || "Your profile";

  $("sideLevel").textContent =
    `${(profile.level || "beginner")[0].toUpperCase()}${(profile.level || "beginner").slice(1)} learner`;

  $("avatarInitial").textContent = (profile.name || "U")
    .charAt(0)
    .toUpperCase();

  $("greeting").textContent = profile.name
    ? `Good day, ${profile.name}. Let's explore your data.`
    : "Good day. Let's explore your data.";
}

// --------------------------------------------------
// DATASET DISPLAY
// --------------------------------------------------

function renderDataset() {
  $("recordCount").textContent = (a?.rows || 0).toLocaleString();

  $("datasetSummary").textContent = a?.summary || "No dataset available.";

  $("tableHead").innerHTML = `
    <tr>
      ${(a?.columns || [])
        .map((column) => `<th>${escapeHTML(column)}</th>`)
        .join("")}
    </tr>
  `;

  $("tableBody").innerHTML = rows
    .slice(0, 5)
    .map(
      (row) => `
        <tr>
          ${(a?.columns || [])
            .map((column) => `<td>${escapeHTML(row[column])}</td>`)
            .join("")}
        </tr>
      `,
    )
    .join("");

  $("datasetMeta").textContent =
    `${rows.length} records · ${a?.columns?.length || 0} columns · Automatically analysed`;
}

// --------------------------------------------------
// BEHAVIOUR AND ACTIVITY
// --------------------------------------------------

function activityLabel(event) {
  const chartName = nameOf(event.chart);

  if (event.type === "rating") {
    return `Rated ${chartName} ${event.rating}/5`;
  }

  if (event.type === "accept") {
    return `Accepted ${chartName}`;
  }

  if (event.type === "dismiss") {
    return `Dismissed ${chartName}`;
  }

  if (event.type === "assessment") {
    return `Completed ${chartName} assessment (${event.score}%)`;
  }

  return `Viewed ${chartName}`;
}

function renderBehaviour() {
  const behaviour = behaviourSignals(events, contextOf(a));

  $("interactionCount").textContent = events.length;
  $("viewsMetric").textContent = behaviour.views;
  $("ratingsMetric").textContent = behaviour.feedback;

  $("positiveMetric").textContent = behaviour.feedback
    ? `${Math.round((behaviour.positive / behaviour.feedback) * 100)}%`
    : "—";

  $("activityList").innerHTML = events.length
    ? events
        .slice(0, 5)
        .map(
          (event) => `
            <div class="activity-entry">
              <span>${escapeHTML(activityLabel(event))}</span>
              <small>
                ${new Date(event.at).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </small>
            </div>
          `,
        )
        .join("")
    : `
      <div class="empty-state">
        Your chart interactions will appear here.
      </div>
    `;
}

// --------------------------------------------------
// RECOMMENDATION DISPLAY
// --------------------------------------------------

function renderRecommendations() {
  $("chartCount").textContent = list.length;
  $("topMatch").textContent = list[0]?.label || "—";

  $("chartSelector").innerHTML = list
    .map(
      (recommendation) => `
        <option value="${escapeHTML(recommendation.key)}">
          ${escapeHTML(recommendation.label)}
        </option>
      `,
    )
    .join("");

  $("chartSelector").value = currentChart || "";

  const box = $("recommendationList");

  if (!box) return;

  const best = list[0];
  const note = $("weightNote");

  if (note) {
    note.textContent = best?.evidence
      ? `Learning from ${best.evidence} feedback event(s) on this data type. Behavioural evidence is influencing the ranking.`
      : "No behavioural feedback yet for this data type. Recommendations currently rely on dataset and learner-profile rules.";
  }

  box.innerHTML = list.length
    ? list
        .map(
          (recommendation, index) => `
            <article
              class="recommendation-card ${
                recommendation.key === currentChart ? "selected" : ""
              }"
              data-chart="${escapeHTML(recommendation.key)}"
              tabindex="0"
              role="button"
              aria-label="Preview ${escapeHTML(recommendation.label)}"
            >
              <div class="chart-symbol">
                ${recommendation.icon}
              </div>

              <div>
                <div class="rec-title">
                  ${index === 0 ? "★ " : ""}${escapeHTML(recommendation.label)}
                </div>

                <div class="rec-reason">
                  ${escapeHTML(recommendation.reason)}
                </div>
              </div>

              <div class="score">
                ${recommendation.score}%
                <small>MATCH</small>
              </div>
            </article>
          `,
        )
        .join("")
    : `<div class="empty-state">No chart recommendations are available for this dataset.</div>`;

  box.querySelectorAll(".recommendation-card").forEach((element) => {
    const choose = () => selectChart(element.dataset.chart);

    element.addEventListener("click", choose);

    element.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        choose();
      }
    });
  });
}

// --------------------------------------------------
// CHART RENDERING
// --------------------------------------------------

function drawChart() {
  if (!currentChart || !rows.length) return;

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
          labels: {
            boxWidth: 8,
            font: { size: 9 },
            color: "#718079",
          },
        },

        tooltip: { enabled: true },
      },

      scales: circular
        ? {}
        : {
            x: {
              type: scatter ? "linear" : "category",
              title: {
                display: scatter,
                text: data.xLabel || "X",
              },
              grid: { display: false },
              ticks: {
                color: "#87958c",
                font: { size: 9 },
              },
            },

            y: {
              beginAtZero: true,
              title: {
                display: scatter,
                text: data.label || "Y",
              },
              grid: { color: "#edf1ed" },
              ticks: {
                color: "#87958c",
                font: { size: 9 },
              },
            },
          },
    },
  });

  const recommendation = list.find((item) => item.key === currentChart);

  $("previewTitle").textContent = `${recommendation?.label || "Chart"} preview`;

  $("chartCaption").textContent =
    `${recommendation?.reason || "Visualisation preview"} · Based on ${a.rows} dataset records.`;

  $("startAssessmentBtn").disabled = false;
}

// --------------------------------------------------
// CHART SELECTION AND FEEDBACK
// --------------------------------------------------

function selectChart(key) {
  if (!list.some((recommendation) => recommendation.key === key)) {
    return;
  }

  if (key !== currentChart) {
    currentChart = key;

    // A chart view is recorded as exposure, not a positive rating.
    log("view", key);

    renderBehaviour();
  }

  renderRecommendations();
  drawChart();

  // Hide the previous assessment when a different chart is selected.
  hideAssessment();
}

function feedback(type, rating) {
  const selectedChart = currentChart;

  if (!selectedChart) return;

  log(type, selectedChart, rating ? { rating } : {});

  refresh();
  renderBehaviour();
  renderRecommendations();
  drawChart();

  const message =
    type === "rating"
      ? `Rated ${nameOf(selectedChart)} ${rating}/5.`
      : type === "accept"
        ? `Accepted ${nameOf(selectedChart)}.`
        : `Dismissed ${nameOf(selectedChart)}.`;

  toast(`${message} Recommendations updated.`);
}

// --------------------------------------------------
// ASSESSMENT SYSTEM
// --------------------------------------------------

function hideAssessment() {
  const panel = $("assessmentPanel");

  panel.hidden = true;
  panel.style.display = "none";

  $("assessmentQuestions").innerHTML = "";
  $("assessmentResult").innerHTML = "";
  $("assessmentResult").hidden = true;

  assessmentQuestions = [];
  assessmentChart = null;
}

function startAssessment() {
  if (!currentChart) {
    toast("Select a chart before starting an assessment.");
    return;
  }

  const data = chartData(rows, a, currentChart);

  assessmentQuestions = getChartAssessment(currentChart, data);
  assessmentChart = currentChart;

  if (!assessmentQuestions?.length) {
    toast("No assessment questions could be generated for this chart.");
    return;
  }

  const panel = $("assessmentPanel");

  panel.hidden = false;
  panel.style.display = "block";

  $("assessmentResult").hidden = true;
  $("assessmentResult").innerHTML = "";

  $("assessmentIntro").textContent =
    `Answer the following questions about your ${nameOf(currentChart)} visualisation.`;

  $("assessmentQuestions").innerHTML = assessmentQuestions
    .map(
      (question, index) => `
        <fieldset class="assessment-question">
          <legend>
            ${index + 1}. ${escapeHTML(question.question)}
          </legend>

          <div class="assessment-options">
            ${question.options
              .map(
                (option, optionIndex) => `
                  <label class="assessment-option">
                    <input
                      type="radio"
                      name="question-${escapeHTML(question.id)}"
                      value="${escapeHTML(option)}"
                      required
                    />

                    <span>${escapeHTML(option)}</span>
                  </label>
                `,
              )
              .join("")}
          </div>
        </fieldset>
      `,
    )
    .join("");

  $("assessmentForm").style.display = "block";
  $("submitAssessmentBtn").disabled = false;

  panel.scrollIntoView({
    behavior: "smooth",
    block: "start",
  });
}

function renderAssessmentResult(result) {
  const resultBox = $("assessmentResult");

  resultBox.hidden = false;

  resultBox.innerHTML = `
    <div class="assessment-score">
      <div class="eyebrow">YOUR RESULT</div>

      <h3>${result.score}%</h3>

      <p>
        You answered ${result.correct} out of ${result.total}
        questions correctly.
      </p>
    </div>

    <div class="assessment-review">
      ${result.results
        .map(
          (item, index) => `
            <div class="assessment-review-item">
              <strong>
                ${index + 1}. ${escapeHTML(
                  item.question?.question ?? item.question,
                )}
              </strong>

              <p>
                Your answer:
                ${escapeHTML(item.selected ?? "Not answered")}
              </p>

              <p>
                Correct answer:
                ${escapeHTML(item.correctAnswer)}
              </p>

              <span class="${
                item.correct ? "answer-correct" : "answer-incorrect"
              }">
                ${item.correct ? "Correct" : "Incorrect"}
              </span>

              <p class="assessment-explanation">
                ${escapeHTML(item.explanation || "")}
              </p>
            </div>
          `,
        )
        .join("")}
    </div>
  `;
}

function finishAssessment(event) {
  event.preventDefault();

  if (!assessmentQuestions.length || !assessmentChart) return;

  const formData = new FormData($("assessmentForm"));
  const answers = {};

  assessmentQuestions.forEach((question) => {
    answers[question.id] = formData.get(`question-${question.id}`);
  });

  const submission = submitChartAssessment({
    events,
    chart: assessmentChart,
    kind: contextOf(a),
    questions: assessmentQuestions,
    answers,
  });

  // The learning module returns both the graded result and updated events.
  events = submission.events;

  save();

  $("assessmentForm").style.display = "none";

  renderAssessmentResult(submission.result);

  // Assessment evidence now contributes to recommendation ranking.
  refresh();
  renderBehaviour();
  renderRecommendations();
  drawChart();

  toast(
    `Assessment completed: ${submission.result.score}%. Recommendations updated.`,
  );

  $("assessmentResult").scrollIntoView({
    behavior: "smooth",
    block: "nearest",
  });
}

// --------------------------------------------------
// PROFILE FORM
// --------------------------------------------------

$("profileForm").addEventListener("submit", (event) => {
  event.preventDefault();

  profile = {
    name: $("userName").value.trim(),

    education: $("education")?.value || "undergraduate",
    field: $("field")?.value || "computer-science",

    objective: $("learningGoal")?.value.trim() || "",
    learningMode: $("learningMode")?.value || "visual",

    challenges: Array.from(
      document.querySelectorAll('input[name="challenge"]:checked'),
    ).map((checkbox) => checkbox.value),

    level: $("level").value,
    preference: $("preference").value,
    confidence: Number($("confidence").value),
  };

  save();
  render();

  toast("Learning profile saved. Recommendations updated.");
});

$("confidence").addEventListener("input", (event) => {
  $("confidenceValue").textContent = `${event.target.value} / 5`;
});

// --------------------------------------------------
// DATASET UPLOAD
// --------------------------------------------------

$("csvUpload").addEventListener("change", async (event) => {
  const file = event.target.files[0];

  if (!file) return;

  try {
    const parsed = parseCSV(await file.text());

    if (!parsed.length) {
      throw new Error("No data rows found.");
    }

    rows = parsed;

    $("datasetName").textContent = file.name;

    currentChart = null;
    hideAssessment();

    save();
    render();

    toast(`Loaded ${rows.length} records from CSV.`);
  } catch (error) {
    toast(error.message || "Could not read this CSV.");
  }

  event.target.value = "";
});

$("restoreSample").addEventListener("click", () => {
  rows = sampleBankData;

  $("datasetName").textContent = SAMPLE_NAME;

  currentChart = null;
  hideAssessment();

  save();
  render();

  toast("Sample bank dataset restored.");
});

// --------------------------------------------------
// INTERACTION CONTROLS
// --------------------------------------------------

$("chartSelector").addEventListener("change", (event) => {
  selectChart(event.target.value);
});

$("profileJump").addEventListener("click", () => {
  $("profile").scrollIntoView({
    behavior: "smooth",
  });
});

$("startAssessmentBtn").addEventListener("click", startAssessment);

$("assessmentForm").addEventListener("submit", finishAssessment);

$("acceptBtn")?.addEventListener("click", () => {
  feedback("accept");
});

$("dismissBtn")?.addEventListener("click", () => {
  feedback("dismiss");
});

document.querySelectorAll("[data-rate]").forEach((button) => {
  button.addEventListener("click", () => {
    feedback("rating", Number(button.dataset.rate));
  });
});

// Simulated feedback is retained for testing the adaptive engine.
$("simulateBtn").addEventListener("click", () => {
  if (!list.length) return;

  const pick = list[Math.floor(Math.random() * list.length)].key;
  const rating = 1 + Math.floor(Math.random() * 5);

  currentChart = pick;
  feedback("rating", rating);
});

// --------------------------------------------------
// RESET
// --------------------------------------------------

$("resetBtn").addEventListener("click", () => {
  if (!confirm("Reset profile, dataset and interaction history?")) {
    return;
  }

  storage.clear();

  rows = sampleBankData;

  profile = {
    name: "",
    education: "undergraduate",
    field: "computer-science",
    objective: "",
    learningMode: "visual",
    challenges: [],
    level: "beginner",
    preference: "simple",
    confidence: 3,
  };

  events = [];
  currentChart = null;

  $("datasetName").textContent = SAMPLE_NAME;

  hideAssessment();

  render();

  toast("Demo reset.");
});

// --------------------------------------------------
// INITIALISE APPLICATION
// --------------------------------------------------

function render() {
  refresh();

  renderProfile();
  renderDataset();
  renderBehaviour();
  renderRecommendations();

  if (currentChart) {
    drawChart();
  }
}

hideAssessment();
render();
