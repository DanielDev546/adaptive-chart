// behavior.js
// Learner behaviour and assessment intelligence.

export const PRIOR_M = 3;
export const BLEND_K = 5;
export const MAX_WEIGHT = 0.75;
export const MAX_EVENTS = 5000;

const SESSION_ID = globalThis.crypto?.randomUUID?.() ?? `session-${Date.now()}`;

export function recordEvent(events = [], event) {
  const entry = {
    ...event,
    id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`,
    session: SESSION_ID,
    at: new Date().toISOString(),
  };

  return [entry, ...events].slice(0, MAX_EVENTS);
}

export function eventReward(event) {
  switch (event.type) {
    case "accept":
      return 0.75;

    case "dismiss":
      return 0;

    case "rating": {
      const rating = Number(event.rating);

      if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
        return null;
      }

      return (rating - 1) / 4;
    }

    default:
      return null;
  }
}

export function assessmentReward(event) {
  if (event.type !== "assessment") return null;

  const score = Number(event.score);

  if (!Number.isFinite(score) || score < 0 || score > 100) {
    return null;
  }

  return score / 100;
}

export function behaviourSignals(events = [], kind) {
  const signals = {
    views: 0,
    feedback: 0,
    positive: 0,
    contextN: 0,
    assessmentN: 0,
    chartStats: {},
  };

  for (const event of events) {
    if (event.type === "view") {
      signals.views++;
      continue;
    }

    // Ignore events from other dataset contexts.
    if (kind && event.kind !== kind) continue;

    const chart = event.chart;

    if (!chart) continue;

    const stat = (signals.chartStats[chart] ??= {
      sum: 0,
      n: 0,
      ratingSum: 0,
      ratingN: 0,
      assessmentSum: 0,
      assessmentN: 0,
      acceptN: 0,
      dismissN: 0,
    });

    const reward = eventReward(event);

    if (reward !== null) {
      stat.sum += reward;
      stat.n++;

      signals.feedback++;
      signals.contextN++;

      if (reward >= 0.75) signals.positive++;

      if (event.type === "rating") {
        stat.ratingSum += reward;
        stat.ratingN++;
      }

      if (event.type === "accept") stat.acceptN++;
      if (event.type === "dismiss") stat.dismissN++;
    }

    const assessment = assessmentReward(event);

    if (assessment !== null) {
      stat.assessmentSum += assessment;
      stat.assessmentN++;

      signals.assessmentN++;
    }
  }

  return signals;
}

export function behaviourScore(stat, m = PRIOR_M) {
  if (!stat) return 0.5;

  const sum = stat.sum ?? 0;
  const n = stat.n ?? 0;

  return (sum + 0.5 * m) / (n + m);
}

export function understandingScore(stat, m = PRIOR_M) {
  if (!stat || !stat.assessmentN) return 0.5;

  const sum = stat.assessmentSum ?? 0;
  const n = stat.assessmentN ?? 0;

  return (sum + 0.5 * m) / (n + m);
}

export function blendWeight(n, k = BLEND_K) {
  return Math.min(MAX_WEIGHT, n / (n + k));
}
