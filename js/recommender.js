import { aggregate } from "./analyzer.js";
import { behaviourSignals, behaviourScore, blendWeight } from "./behavior.js";

// Four distinct chart types (doughnut removed: it duplicated pie).
const chartInfo = {
  bar: {
    label: "Bar chart",
    icon: "▥",
    description: "Compare values across categories.",
    preference: ["simple", "comparison"],
  },
  line: {
    label: "Line chart",
    icon: "⌁",
    description: "Reveal patterns and changes over time.",
    preference: ["trend"],
  },
  pie: {
    label: "Pie chart",
    icon: "◔",
    description: "Show how categories contribute to a whole.",
    preference: ["distribution"],
  },
  scatter: {
    label: "Scatter plot",
    icon: "⠿",
    description: "Explore relationships between two numeric variables.",
    preference: ["relationship"],
  },
};

// How well each chart suits each kind of dataset (rule-based prior).
const DATA_FIT = {
  "time-series": { line: 0.98, bar: 0.78, scatter: 0.62, pie: 0.42 },
  "categorical-numeric": { bar: 0.98, pie: 0.78, scatter: 0.55, line: 0.38 },
  "numeric-pair": { scatter: 0.98, bar: 0.68, line: 0.58, pie: 0.4 },
  other: { bar: 0.8, pie: 0.8, line: 0.35, scatter: 0.35 },
};

const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));

// The "context" behaviour is learned in.
export function contextOf(analysis) {
  if (analysis.kind === "time-series") return "time-series";
  if (analysis.kind === "categorical-numeric") return "categorical-numeric";
  if (analysis.numeric.length >= 2) return "numeric-pair";
  return "other";
}

export function recommend(profile, analysis, events) {
  const kind = contextOf(analysis);
  const signals = behaviourSignals(events, kind);
  const w = blendWeight(signals.contextN);
  const conf = Number(profile.confidence) || 3;

  return (
    Object.entries(chartInfo)
      .map(([key, info]) => {
        // 1) profile fit
        let profileScore = info.preference.includes(profile.preference)
          ? 1
          : 0.42;
        if (profile.level === "beginner" && ["bar", "pie"].includes(key))
          profileScore += 0.12;
        if (profile.level === "advanced" && ["scatter", "line"].includes(key))
          profileScore += 0.12;
        if (["scatter", "line"].includes(key)) {
          if (conf <= 2) profileScore -= 0.12;
          else if (conf >= 4) profileScore += 0.06;
        }
        profileScore = clamp(profileScore);

        // 2) data fit
        const dataScore = DATA_FIT[kind][key];

        // 3) rule score (profile 35 : data 40, normalised)
        const ruleScore = (profileScore * 0.35 + dataScore * 0.4) / 0.75;

        // 4) behaviour score (smoothed mean reward in this context)
        const stat = signals.chartStats[key];
        const behaviour = behaviourScore(stat);

        // 5) adaptive blend: evidence shifts trust from rules to behaviour
        const final = (1 - w) * ruleScore + w * behaviour;
        const score = Math.round(final * 100);

        const reasons = [];
        if (info.preference.includes(profile.preference))
          reasons.push("matches your stated preference");
        if (dataScore >= 0.75)
          reasons.push("fits the structure of this dataset");
        if (stat?.n && behaviour > 0.6)
          reasons.push(`rated well by you (${stat.n} in this data type)`);
        if (stat?.n && behaviour < 0.4)
          reasons.push(`you rated it low (${stat.n} in this data type)`);
        if (!reasons.length)
          reasons.push("a useful alternative for exploring this data");

        return {
          key,
          ...info,
          score,
          reason: reasons.join(" · "),
          dataScore,
          profileScore,
          ruleScore,
          behaviourScore: behaviour,
          weight: w,
          evidence: signals.contextN,
          kind,
        };
      })
      // tie-break on data fit so the order is deterministic
      .sort((a, b) => b.score - a.score || b.dataScore - a.dataScore)
  );
}

export function chartData(rows, analysis, key) {
  const measure = analysis.amount || analysis.numeric[0];
  const dimension =
    analysis.date || analysis.category || analysis.categorical[0];
  if (key === "scatter" && analysis.numeric.length >= 2) {
    const xKey = analysis.numeric[0],
      yKey = analysis.numeric[1];
    const points = rows
      .map((r) => ({
        x: Number(String(r[xKey] ?? 0).replace(/,/g, "")),
        y: Number(String(r[yKey] ?? 0).replace(/,/g, "")),
      }))
      .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
    return { points, label: yKey, xLabel: xKey };
  }
  if (!measure || !dimension)
    return {
      labels: ["Records"],
      values: [rows.length],
      label: "Record count",
    };
  let data = aggregate(rows, dimension, measure, "sum");
  if (key === "line" && analysis.date)
    data = data.sort((a, b) => String(a.label).localeCompare(String(b.label)));
  if (!data.length)
    return {
      labels: ["Records"],
      values: [rows.length],
      label: "Record count",
    };
  return {
    labels: data.map((x) => x.label),
    values: data.map((x) => Math.round(x.value * 100) / 100),
    label: measure,
  };
}

export { chartInfo };
