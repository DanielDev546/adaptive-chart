// learning.js

import { recordEvent } from "./behavior.js";
import { createAssessment, gradeAssessment } from "./assessment.js";
import { recommend } from "./recommender.js";

// Create a quiz for the currently selected chart.
export function getChartAssessment(chartKey, data) {
  return createAssessment(chartKey, data);
}

// Grade answers and produce a behavioural event.
export function submitChartAssessment({
  events,
  chart,
  kind,
  questions,
  answers,
}) {
  const result = gradeAssessment(questions, answers);

  const updatedEvents = recordEvent(events, {
    type: "assessment",
    chart,
    kind,
    score: result.score,
    correct: result.correct,
    total: result.total,
  });

  return {
    result,
    events: updatedEvents,
  };
}

// Recalculate recommendations after feedback or assessment.
export function updateRecommendations(profile, analysis, events) {
  return recommend(profile, analysis, events);
}
