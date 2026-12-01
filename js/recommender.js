// recommender.js
// Adaptive chart recommendation engine.

import { aggregate, parseNumber } from "./analyzer.js";

import {
  behaviourSignals,
  behaviourScore,
  understandingScore,
  blendWeight,
} from "./behavior.js";

export const chartInfo = {
  bar: {
    label: "Bar chart",
    icon: "▥",
    description: "Compare values across categories.",
    preference: ["comparison", "simple"],
    objectives: ["comparison", "ranking", "distribution"],
  },

  line: {
    label: "Line chart",
    icon: "⌁",
    description: "Reveal patterns and changes over time.",
    preference: ["trend"],
    objectives: ["trend", "change", "time"],
  },

  pie: {
    label: "Pie chart",
    icon: "◔",
    description: "Show how categories contribute to a whole.",
    preference: ["distribution"],
    objectives: ["distribution", "proportion", "composition"],
  },

  scatter: {
    label: "Scatter plot",
    icon: "⠿",
    description: "Explore relationships between two numeric variables.",
    preference: ["relationship"],
    objectives: ["relationship", "correlation", "association"],
  },
};

const DATA_FIT = {
  "time-series": {
    line: 0.98,
    bar: 0.78,
    scatter: 0.55,
    pie: 0.35,
  },

  "categorical-numeric": {
    bar: 0.98,
    pie: 0.78,
    scatter: 0.45,
    line: 0.38,
  },

  "numeric-pair": {
    scatter: 0.98,
    bar: 0.45,
    line: 0.35,
    pie: 0.15,
  },

  other: {
    bar: 0.65,
    pie: 0.45,
    line: 0.35,
    scatter: 0.35,
  },
};

const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));

export function contextOf(analysis) {
  if (analysis.date && analysis.amount) return "time-series";

  if (analysis.category && analysis.amount) {
    return "categorical-numeric";
  }

  if (analysis.numeric.length >= 2) return "numeric-pair";

  return "other";
}

function profileFit(chart, profile = {}) {
  let score = 0.5;

  if (chart.preference.includes(profile.preference)) {
    score = 1;
  }

  const level = profile.level || "beginner";

  // Beginner level influences support requirements,
  // not whether a technically suitable chart is rejected.
  if (level === "beginner") {
    score += ["bar", "line"].includes(chart.key) ? 0.04 : 0;
  }

  if (level === "advanced") {
    score += ["scatter", "line"].includes(chart.key) ? 0.04 : 0;
  }

  return clamp(score);
}

function objectiveFit(chart, objective) {
  if (!objective) return 0.5;

  return chart.objectives.includes(objective) ? 1 : 0.3;
}

function makeReasons({
  dataScore,
  profileScore,
  objectiveScore,
  stat,
  assessment,
  understanding,
}) {
  const reasons = [];

  if (dataScore >= 0.75) {
    reasons.push("Suitable for the structure of this dataset");
  }

  if (profileScore >= 0.9) {
    reasons.push("Matches your stated learning preference");
  }

  if (objectiveScore >= 0.9) {
    reasons.push("Matches your learning objective");
  }

  if (stat?.ratingN && stat.ratingSum / stat.ratingN >= 0.6) {
    reasons.push("Previous ratings indicate positive satisfaction");
  }

  if (stat?.acceptN) {
    reasons.push("Previously accepted by you");
  }

  if (stat?.dismissN) {
    reasons.push("Previous dismissals are considered");
  }

  if (assessment?.assessmentN) {
    reasons.push(
      `Based on ${assessment.assessmentN} completed learning assessments`,
    );

    if (understanding >= 0.7) {
      reasons.push("Your assessment results show good understanding");
    } else if (understanding < 0.4) {
      reasons.push("Additional learning support may be helpful");
    }
  }

  if (!reasons.length) {
    reasons.push("Recommended as an alternative for exploring this dataset");
  }

  return reasons;
}

export function recommend(profile = {}, analysis, events = []) {
  if (!analysis || !analysis.numeric) return [];

  const kind = contextOf(analysis);
  const signals = behaviourSignals(events, kind);

  const behaviourWeight = blendWeight(signals.contextN, 5);

  return Object.entries(chartInfo)
    .map(([key, info]) => {
      const chart = { key, ...info };

      const dataScore = DATA_FIT[kind]?.[key] ?? 0.35;

      const learnerScore = profileFit(chart, profile);
      const objectiveScore = objectiveFit(chart, profile.objective);

      // Base rule score.
      const ruleScore =
        dataScore * 0.5 + learnerScore * 0.3 + objectiveScore * 0.2;

      const stat = signals.chartStats[key];

      const behaviour = behaviourScore(stat);

      const understanding = understandingScore(stat);

      const assessmentCount = stat?.assessmentN ?? 0;

      // Assessment influence grows only when actual assessment
      // evidence is available.
      const assessmentWeight = assessmentCount
        ? Math.min(0.16, (assessmentCount / (assessmentCount + 5)) * 0.16)
        : 0;

      // Keep some trust in rules even after many interactions.
      const remainingWeight = 1 - behaviourWeight * 0.24 - assessmentWeight;

      const finalScore =
        remainingWeight * ruleScore +
        behaviourWeight * 0.24 * behaviour +
        assessmentWeight * understanding;

      const score = Math.round(clamp(finalScore) * 100);

      return {
        key,
        ...info,
        score,
        dataScore,
        profileScore: learnerScore,
        objectiveScore,
        ruleScore,
        behaviourScore: behaviour,
        understandingScore: understanding,
        behaviourWeight,
        assessmentWeight,
        evidence: signals.contextN,
        assessmentEvidence: assessmentCount,
        kind,

        reason: makeReasons({
          dataScore,
          profileScore: learnerScore,
          objectiveScore,
          stat,
          assessment: stat,
          understanding,
        }).join(" · "),
      };
    })
    .sort((a, b) => b.score - a.score || b.dataScore - a.dataScore);
}

// Generates safe chart data from actual records.

export function chartData(rows, analysis, key) {
  const measure = analysis.amount || analysis.numeric[0];

  const dimension =
    analysis.date || analysis.category || analysis.categorical[0];

  if (key === "scatter" && analysis.numeric.length >= 2) {
    const xKey = analysis.numeric[0];
    const yKey = analysis.numeric[1];

    const points = rows
      .map((row) => ({
        x: parseNumber(row[xKey]),
        y: parseNumber(row[yKey]),
      }))
      .filter((point) => point.x !== null && point.y !== null);

    return {
      points,
      label: yKey,
      xLabel: xKey,
    };
  }

  if (!measure || !dimension) {
    return {
      labels: ["Records"],
      values: [rows.length],
      label: "Record count",
    };
  }

  const sort = key === "line" && analysis.date ? "none" : "value";

  let data = aggregate(rows, dimension, measure, "sum", {
    sort,
    limit: 50,
  });

  if (key === "line" && analysis.date) {
    data.sort((a, b) => {
      const dateA = Date.parse(a.label);
      const dateB = Date.parse(b.label);

      if (Number.isFinite(dateA) && Number.isFinite(dateB)) {
        return dateA - dateB;
      }

      return a.label.localeCompare(b.label);
    });
  }

  if (!data.length) {
    return {
      labels: ["Records"],
      values: [rows.length],
      label: "Record count",
    };
  }

  return {
    labels: data.map((item) => item.label),
    values: data.map((item) => Math.round(item.value * 100) / 100),
    label: measure,
  };
}
