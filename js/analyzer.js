// analyzer.js
// Dataset intelligence and statistical analysis.

const norm = (value) =>
  String(value ?? "")
    .toLowerCase()
    .trim();

export function parseNumber(value) {
  if (value === null || value === undefined || value === "") return null;

  const cleaned = String(value)
    .replace(/,/g, "")
    .replace(/[₦$€£%]/g, "")
    .trim();

  if (!cleaned) return null;

  const number = Number(cleaned);
  return Number.isFinite(number) ? number : null;
}

const isNumeric = (value) => parseNumber(value) !== null;

function isIdentifier(column, values) {
  const name = norm(column);

  if (
    /(^id$|_id$|id_|identifier|reference|account_number|transaction_number|serial)/i.test(
      name,
    )
  ) {
    return true;
  }

  const valid = values.filter((v) => v !== null && v !== undefined && v !== "");
  if (!valid.length) return false;

  const uniqueRatio = new Set(valid.map(String)).size / valid.length;

  // High-cardinality numeric columns are often identifiers.
  const numericRatio = valid.filter(isNumeric).length / valid.length;

  return numericRatio > 0.95 && uniqueRatio > 0.95;
}

function isDateColumn(column, values) {
  const name = norm(column);

  const nameSuggestsDate =
    /date|timestamp|datetime|transaction_time|created_at/i.test(name);

  const valid = values.filter((v) => v !== null && v !== "");
  if (!valid.length) return false;

  const dateRatio =
    valid.filter((value) => {
      // Avoid treating ordinary numbers as dates.
      if (typeof value === "number" || /^\d{4}$/.test(String(value).trim())) {
        return false;
      }

      return !Number.isNaN(Date.parse(value));
    }).length / valid.length;

  return nameSuggestsDate ? dateRatio >= 0.6 : dateRatio >= 0.9;
}

function getStatistics(values) {
  const sorted = values.filter((v) => v !== null).sort((a, b) => a - b);

  if (!sorted.length) {
    return { min: null, max: null, mean: null, median: null };
  }

  const sum = sorted.reduce((a, b) => a + b, 0);
  const middle = Math.floor(sorted.length / 2);

  return {
    min: sorted[0],
    max: sorted[sorted.length - 1],
    mean: sum / sorted.length,
    median:
      sorted.length % 2
        ? sorted[middle]
        : (sorted[middle - 1] + sorted[middle]) / 2,
  };
}

function classifyColumn(column, rows) {
  const values = rows.map((row) => row[column]);
  const valid = values.filter((v) => v !== null && v !== undefined && v !== "");

  const missing = values.length - valid.length;
  const unique = new Set(valid.map(String)).size;

  if (!valid.length)
    return {
      type: "empty",
      missing,
      unique,
    };

  if (isIdentifier(column, values))
    return {
      type: "identifier",
      missing,
      unique,
    };

  if (isDateColumn(column, values))
    return {
      type: "date",
      missing,
      unique,
    };

  const numericRatio = valid.filter(isNumeric).length / valid.length;

  if (numericRatio >= 0.8)
    return {
      type: "numeric",
      missing,
      unique,
      statistics: getStatistics(valid.map(parseNumber)),
    };

  return {
    type: unique <= Math.min(30, valid.length * 0.5) ? "categorical" : "text",
    missing,
    unique,
  };
}

export function analyseDataset(rows = []) {
  if (!Array.isArray(rows) || !rows.length) {
    return {
      rows: 0,
      columns: [],
      numeric: [],
      categorical: [],
      dates: [],
      identifiers: [],
      date: null,
      amount: null,
      category: null,
      kind: "other",
      summary: "No data loaded.",
    };
  }

  const columns = Object.keys(rows[0]);

  const columnInfo = Object.fromEntries(
    columns.map((column) => [column, classifyColumn(column, rows)]),
  );

  const numeric = columns.filter((c) => columnInfo[c].type === "numeric");
  const categorical = columns.filter(
    (c) => columnInfo[c].type === "categorical",
  );
  const dates = columns.filter((c) => columnInfo[c].type === "date");
  const identifiers = columns.filter(
    (c) => columnInfo[c].type === "identifier",
  );

  // Detect common student-performance datasets.
  const studentFields = [
    "student_id",
    "study_hours_per_week",
    "attendance_percentage",
    "final_score",
    "performance",
  ];

  const normalizedColumns = columns.map((c) => norm(c).replace(/\s+/g, "_"));
  const isStudentDataset =
    studentFields.filter((field) => normalizedColumns.includes(field)).length >=
    3;

  const findColumn = (...names) =>
    columns.find((column) =>
      names.includes(norm(column).replace(/\s+/g, "_")),
    ) || null;

  const date =
    dates.find((c) => /date|time|timestamp/i.test(c)) || dates[0] || null;

  const amount = isStudentDataset
    ? findColumn("final_score", "midterm_score")
    : numeric.find((c) =>
        /amount|value|sales|revenue|price|cost|total|profit|balance/i.test(c),
      ) ||
      numeric[0] ||
      null;

  const category = isStudentDataset
    ? findColumn("performance", "gender", "parental_education")
    : categorical.find((c) =>
        /category|type|group|department|region|product|method|segment|branch/i.test(
          c,
        ),
      ) ||
      categorical[0] ||
      null;

  let kind = "other";

  if (date && amount) {
    kind = "time-series";
  } else if (category && amount) {
    kind = "categorical-numeric";
  } else if (numeric.length >= 2) {
    kind = "numeric-pair";
  }

  const missingValues = Object.values(columnInfo).reduce(
    (total, info) => total + info.missing,
    0,
  );

  return {
    rows: rows.length,
    columns,
    columnInfo,
    numeric,
    categorical,
    dates,
    identifiers,
    date,
    amount,
    category,
    kind,
    isStudentDataset,
    missingValues,
    summary:
      `${rows.length} records · ${columns.length} fields · ` +
      `${numeric.length} numeric fields · ${kind.replace("-", " ")}`,
  };
}

// Flexible aggregation.
// Options:
// { mode: "sum" | "average", sort: "value" | "label" | "none", limit: 12 }

export function aggregate(
  rows,
  dimension,
  measure,
  mode = "sum",
  options = {},
) {
  const { sort = "value", limit = Infinity } = options;

  const groups = new Map();

  for (const row of rows) {
    const rawLabel = row[dimension];

    if (rawLabel === null || rawLabel === undefined || rawLabel === "") {
      continue;
    }

    const label = String(rawLabel);
    const value = parseNumber(row[measure]);

    if (value === null) continue;

    const current = groups.get(label) || {
      sum: 0,
      count: 0,
    };

    current.sum += value;
    current.count++;

    groups.set(label, current);
  }

  let result = [...groups.entries()].map(([label, data]) => ({
    label,
    value: mode === "average" ? data.sum / data.count : data.sum,
    count: data.count,
  }));

  if (sort === "value") {
    result.sort((a, b) => b.value - a.value);
  } else if (sort === "label") {
    result.sort((a, b) => a.label.localeCompare(b.label));
  }

  return result.slice(0, limit);
}

// American spelling alias for convenience.
export const analyzeDataset = analyseDataset;
