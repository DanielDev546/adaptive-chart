export const sampleBankData = [
  {
    date: "2026-01-05",
    category: "Food",
    amount: 18500,
    type: "Expense",
    description: "Grocery purchase",
  },
  {
    date: "2026-01-08",
    category: "Transport",
    amount: 7500,
    type: "Expense",
    description: "Ride and fuel",
  },
  {
    date: "2026-01-12",
    category: "Salary",
    amount: 250000,
    type: "Income",
    description: "Monthly salary",
  },
  {
    date: "2026-01-15",
    category: "Utilities",
    amount: 22000,
    type: "Expense",
    description: "Electricity",
  },
  {
    date: "2026-01-18",
    category: "Shopping",
    amount: 34000,
    type: "Expense",
    description: "Household items",
  },
  {
    date: "2026-02-03",
    category: "Food",
    amount: 21000,
    type: "Expense",
    description: "Groceries",
  },
  {
    date: "2026-02-07",
    category: "Transport",
    amount: 9200,
    type: "Expense",
    description: "Transport",
  },
  {
    date: "2026-02-12",
    category: "Salary",
    amount: 250000,
    type: "Income",
    description: "Monthly salary",
  },
  {
    date: "2026-02-16",
    category: "Utilities",
    amount: 18500,
    type: "Expense",
    description: "Internet and power",
  },
  {
    date: "2026-02-20",
    category: "Health",
    amount: 12500,
    type: "Expense",
    description: "Pharmacy",
  },
  {
    date: "2026-03-04",
    category: "Food",
    amount: 19500,
    type: "Expense",
    description: "Groceries",
  },
  {
    date: "2026-03-09",
    category: "Transport",
    amount: 8100,
    type: "Expense",
    description: "Transport",
  },
  {
    date: "2026-03-12",
    category: "Salary",
    amount: 250000,
    type: "Income",
    description: "Monthly salary",
  },
  {
    date: "2026-03-17",
    category: "Shopping",
    amount: 47000,
    type: "Expense",
    description: "Clothing",
  },
  {
    date: "2026-03-21",
    category: "Utilities",
    amount: 20500,
    type: "Expense",
    description: "Electricity",
  },
];

export function parseCSV(text) {
  if (typeof text !== "string" || !text.trim()) {
    throw new Error("The uploaded file is empty.");
  }

  // Remove UTF-8 BOM if present.
  text = text.replace(/^\uFEFF/, "");

  // Detect whether the file uses tabs, commas, or semicolons.
  const firstLine = text.split(/\r?\n/).find((line) => line.trim()) || "";

  const countDelimiter = (line, delimiter) => line.split(delimiter).length - 1;

  const delimiters = ["\t", ",", ";"];
  const delimiter = delimiters.reduce((best, current) =>
    countDelimiter(firstLine, current) > countDelimiter(firstLine, best)
      ? current
      : best,
  );

  // Parse rows while respecting quoted fields.
  const parsedRows = [];
  let row = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"' && quoted && next === '"') {
      cell += '"';
      i++;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === delimiter && !quoted) {
      row.push(cell.trim());
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") i++;

      row.push(cell.trim());

      if (row.some((value) => value !== "")) {
        parsedRows.push(row);
      }

      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  // Add the final cell and row.
  row.push(cell.trim());

  if (row.some((value) => value !== "")) {
    parsedRows.push(row);
  }

  if (parsedRows.length < 2) {
    throw new Error("The CSV needs a header and at least one data row.");
  }

  const headers = parsedRows[0].map((header) => header.trim());

  if (headers.some((header) => !header)) {
    throw new Error("The CSV contains an empty column heading.");
  }

  if (new Set(headers).size !== headers.length) {
    throw new Error("The CSV contains duplicate column headings.");
  }

  const data = parsedRows
    .slice(1)
    .map((values) =>
      Object.fromEntries(
        headers.map((header, index) => [header, values[index] ?? ""]),
      ),
    );

  return data;
}
