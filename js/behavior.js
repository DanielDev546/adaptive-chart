// behavior.js — turns interaction events into learnable signals.
//
// Design:
//  - Views are EXPOSURE only (they never change scores).
//  - Explicit feedback becomes a reward in [0,1]:
//      accept = 1, dismiss = 0, rating r = (r - 1) / 4
//  - Behaviour is learned per (data context, chart), so a rating for "bar"
//    on time-series data does not leak into "bar" on categorical data.
//  - Score = smoothed mean reward:  (sum + 0.5*m) / (n + m)
//  - How much behaviour matters grows with evidence:  w = n / (n + K)

export const PRIOR_M = 3; // prior strength: small = adapts fast but noisy, large = slow but stable
export const BLEND_K = 8; // feedback events at which behaviour carries 50% weight
export const MAX_WEIGHT = 0.8; // rules never disappear completely
export const MAX_EVENTS = 5000;

const SESSION_ID = crypto.randomUUID?.() ?? String(Date.now() + Math.random());

export function recordEvent(events, event) {
  const entry = {
    ...event,
    id: crypto.randomUUID?.() ?? String(Date.now() + Math.random()),
    session: SESSION_ID,
    at: new Date().toISOString(),
  };
  return [entry, ...events].slice(0, MAX_EVENTS);
}

export function eventReward(e) {
  if (e.type === "accept") return 1;
  if (e.type === "dismiss") return 0;
  if (e.type === "rating") return (e.rating - 1) / 4;
  return null; // views and unknown types carry no reward
}

export function behaviourSignals(events, kind) {
  const s = { views: 0, feedback: 0, positive: 0, contextN: 0, chartStats: {} };
  for (const e of events) {
    if (e.type === "view") {
      s.views++;
      continue;
    }
    const r = eventReward(e);
    if (r === null) continue;
    s.feedback++;
    if (r >= 0.75) s.positive++;
    if (!kind || e.kind !== kind) continue; // learn only from this data context
    const c = (s.chartStats[e.chart] ??= { sum: 0, n: 0 });
    c.sum += r;
    c.n++;
    s.contextN++;
  }
  return s;
}

export function behaviourScore(stat, m = PRIOR_M) {
  const sum = stat?.sum ?? 0;
  const n = stat?.n ?? 0;
  return (sum + 0.5 * m) / (n + m);
}

export function blendWeight(n, k = BLEND_K) {
  return Math.min(MAX_WEIGHT, n / (n + k));
}
