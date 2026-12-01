// learningStorage.js

const STORAGE_KEY = "adaptive-chart-learning-v2";

export function loadLearningData() {
  if (typeof localStorage === "undefined") {
    return {
      events: [],
      profile: null,
    };
  }

  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) {
      return {
        events: [],
        profile: null,
      };
    }

    const parsed = JSON.parse(saved);

    return {
      events: Array.isArray(parsed.events) ? parsed.events : [],
      profile: parsed.profile ?? null,
    };
  } catch {
    return {
      events: [],
      profile: null,
    };
  }
}

export function saveLearningData(data) {
  if (typeof localStorage === "undefined") return;

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    console.error("Could not save learning data:", error);
  }
}
