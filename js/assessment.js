// assessment.js
// Short learning assessments for chart interpretation.

export function createAssessment(chartKey, data) {
  const questions = [];

  if (chartKey === "bar") {
    const labels = data.labels || [];
    const values = data.values || [];

    if (values.length) {
      const index = values.indexOf(Math.max(...values));

      questions.push({
        id: "bar-highest",
        question: "Which category has the highest value?",
        options: labels.slice(0, 4).map(String),
        answer: String(labels[index]),
        explanation:
          `${labels[index]} has the highest value (${values[index]}). ` +
          "Bar charts make category comparisons easy.",
      });
    }

    questions.push({
      id: "bar-purpose",
      question: "What is the main purpose of a bar chart?",
      options: [
        "Compare values across categories",
        "Show geographical locations",
        "Display relationships between two continuous variables",
        "Show changes in a single person's behaviour",
      ],
      answer: "Compare values across categories",
      explanation:
        "Bar charts use separate bars to compare quantities across categories.",
    });
  }

  if (chartKey === "line") {
    const values = data.values || [];
    const labels = data.labels || [];

    if (values.length >= 2) {
      const first = values[0];
      const last = values[values.length - 1];

      const trend =
        last > first
          ? "increased"
          : last < first
            ? "decreased"
            : "remained unchanged";

      questions.push({
        id: "line-trend",
        question:
          `Between ${labels[0]} and ${labels[labels.length - 1]}, ` +
          `what happened to the value?`,
        options: ["It increased", "It decreased", "It remained unchanged"],
        answer:
          last > first
            ? "It increased"
            : last < first
              ? "It decreased"
              : "It remained unchanged",
        explanation:
          `The value ${trend} from ${first} to ${last}. ` +
          "A line chart helps reveal changes over time.",
      });
    }

    questions.push({
      id: "line-purpose",
      question: "When is a line chart most useful?",
      options: [
        "Showing trends over time",
        "Comparing unrelated identifiers",
        "Showing category proportions only",
        "Listing database records",
      ],
      answer: "Showing trends over time",
      explanation:
        "Line charts connect ordered observations to reveal trends and changes.",
    });
  }

  if (chartKey === "pie") {
    const values = data.values || [];
    const labels = data.labels || [];

    if (values.length) {
      const total = values.reduce((sum, value) => sum + value, 0);
      const index = values.indexOf(Math.max(...values));
      const percentage =
        total > 0 ? ((values[index] / total) * 100).toFixed(1) : "0";

      questions.push({
        id: "pie-largest",
        question: "Which category contributes the largest share?",
        options: labels.slice(0, 4).map(String),
        answer: String(labels[index]),
        explanation:
          `${labels[index]} contributes approximately ${percentage}% ` +
          "of the displayed total.",
      });
    }

    questions.push({
      id: "pie-purpose",
      question: "What does a pie chart primarily communicate?",
      options: [
        "Parts of a whole",
        "Changes over time",
        "Correlation between variables",
        "Individual transaction sequences",
      ],
      answer: "Parts of a whole",
      explanation:
        "A pie chart represents the proportion of each category within a total.",
    });
  }

  if (chartKey === "scatter") {
    questions.push({
      id: "scatter-purpose",
      question: "What can a scatter plot help you investigate?",
      options: [
        "The relationship between two numerical variables",
        "The proportion of categories in a total",
        "The chronological order of transactions",
        "The names of categorical variables",
      ],
      answer: "The relationship between two numerical variables",
      explanation:
        "Each point represents a pair of numerical observations. " +
        "The arrangement of points can reveal relationships.",
    });

    if (data.xLabel && data.label) {
      questions.push({
        id: "scatter-axes",
        question: `Which variable is displayed on the horizontal axis?`,
        options: [data.xLabel, data.label],
        answer: data.xLabel,
        explanation:
          `${data.xLabel} is the horizontal (X) variable, while ` +
          `${data.label} is the vertical (Y) variable.`,
      });
    }
  }

  return questions;
}

export function gradeAssessment(questions, answers) {
  let correct = 0;

  const results = questions.map((question) => {
    const isCorrect = answers[question.id] === question.answer;

    if (isCorrect) correct++;

    return {
      question: question.question,
      selected: answers[question.id] ?? null,
      correctAnswer: question.answer,
      correct: isCorrect,
      explanation: question.explanation,
    };
  });

  const total = questions.length;

  return {
    score: total ? Math.round((correct / total) * 100) : 0,
    correct,
    total,
    results,
  };
}
