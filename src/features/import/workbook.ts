import { newId, normalizeAnswer } from "@/features/exams/document";
import { type AnswerSheet, OPTION_LETTERS } from "@/types/exam";

/** ExcelJS is large, so it is loaded only when a workbook is read or written. */
async function loadExcelJS() {
  return (await import("exceljs")).default;
}

/** Largest workbook accepted, in bytes. */
export const MAX_WORKBOOK_SIZE = 10 * 1024 * 1024;

export const CLASS_HEADERS = ["kelas", "class", "rombel"];

/** A problem with an uploaded workbook. `code` is an i18n key under `import.errors`. */
export class ImportError extends Error {
  constructor(
    readonly code:
      | "tooLarge"
      | "notXlsx"
      | "unreadable"
      | "noSheet"
      | "tooFewRows"
      | "noQuestions"
      | "noStudents",
    readonly params: Record<string, string | number> = {},
  ) {
    super(code);
    this.name = "ImportError";
  }
}

/** What a workbook holds. The key and answers are not checked here; see `documentIssues`. */
export interface ImportedExam {
  answerKey: string[];
  sheets: AnswerSheet[];
}

/**
 * Reads the text of every cell of a workbook's first sheet, one array per row (empty rows are
 * empty arrays). Throws an `ImportError` for a file that is not a readable `.xlsx` workbook.
 */
export async function readFirstSheet(file: File | Blob, fileName?: string): Promise<string[][]> {
  const name = fileName ?? (file instanceof File ? file.name : "");
  if (name && !name.toLowerCase().endsWith(".xlsx")) throw new ImportError("notXlsx");
  if (file.size > MAX_WORKBOOK_SIZE) throw new ImportError("tooLarge", { max: 10 });

  const ExcelJS = await loadExcelJS();
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(await file.arrayBuffer());
  } catch {
    throw new ImportError("unreadable");
  }

  const sheet = workbook.worksheets[0];
  if (!sheet) throw new ImportError("noSheet");

  const rows: string[][] = [];
  sheet.eachRow({ includeEmpty: true }, (row, rowNumber) => {
    const cells: string[] = [];
    for (let c = 1; c <= sheet.columnCount; c++) cells.push(row.getCell(c).text.trim());
    rows[rowNumber - 1] = cells;
  });
  for (let i = 0; i < rows.length; i++) rows[i] ??= [];
  return rows;
}

/**
 * Reads the first sheet of a workbook in the Qoreksiin template format:
 *
 * - Row 1: `Nama`, optionally `Kelas`, then one column per question.
 * - Row 2: the answer key (column A is a label and ignored).
 * - Row 3 onward: one student per row. Empty rows are skipped; a row with answers but no name is
 *   kept so the teacher can fill the name in.
 *
 * Only problems with the layout throw. Missing or invalid key cells and answers are returned as
 * they are, so they can be shown and fixed in the app.
 */
export async function parseWorkbook(file: File | Blob, fileName?: string): Promise<ImportedExam> {
  const rows = await readFirstSheet(file, fileName);
  if (rows.length < 3) throw new ImportError("tooFewRows");

  const header = rows[0] ?? [];
  const hasClass = CLASS_HEADERS.includes((header[1] ?? "").toLowerCase());
  const firstQuestionCol = hasClass ? 2 : 1;

  // The question columns run until the first empty header cell.
  let lastQuestionCol = firstQuestionCol - 1;
  while ((header[lastQuestionCol + 1] ?? "") !== "") lastQuestionCol++;
  const questionCount = lastQuestionCol - firstQuestionCol + 1;
  if (questionCount < 1) throw new ImportError("noQuestions");

  const keyRow = rows[1] ?? [];
  const answerKey = Array.from({ length: questionCount }, (_, q) =>
    normalizeAnswer(keyRow[firstQuestionCol + q] ?? ""),
  );

  const sheets: AnswerSheet[] = [];
  for (const [i, row] of rows.entries()) {
    if (i < 2) continue;
    const sheet: AnswerSheet = {
      id: newId(),
      name: (row[0] ?? "").trim(),
      className: hasClass ? (row[1] ?? "").trim() : "",
      answers: Array.from({ length: questionCount }, (_, q) =>
        normalizeAnswer(row[firstQuestionCol + q] ?? ""),
      ),
    };
    if (sheet.name || sheet.className || sheet.answers.some((a) => a !== "")) sheets.push(sheet);
  }

  return { answerKey, sheets };
}

export interface TemplateLabels {
  name: string;
  className: string;
  key: string;
  sheetName: string;
  exampleStudent: string;
  exampleClass: string;
}

/** Builds an empty answer workbook with `questionCount` questions and A–E dropdowns. */
export async function buildTemplate(
  questionCount: number,
  labels: TemplateLabels,
): Promise<Uint8Array> {
  const ExcelJS = await loadExcelJS();
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Qoreksiin";
  const sheet = workbook.addWorksheet(labels.sheetName, {
    views: [{ state: "frozen", xSplit: 2, ySplit: 2 }],
  });

  sheet.addRow([
    labels.name,
    labels.className,
    ...Array.from({ length: questionCount }, (_, i) => i + 1),
  ]);
  sheet.addRow([labels.key, ""]);
  sheet.addRow([labels.exampleStudent, labels.exampleClass]);

  sheet.getColumn(1).width = 32;
  sheet.getColumn(2).width = 10;
  for (let c = 3; c < 3 + questionCount; c++) sheet.getColumn(c).width = 5;

  const header = sheet.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEA580C" } };
  header.alignment = { horizontal: "center" };
  const keyRow = sheet.getRow(2);
  keyRow.font = { bold: true };
  keyRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFEDD5" } };

  const lastRow = 500;
  for (let r = 2; r <= lastRow; r++) {
    for (let c = 3; c < 3 + questionCount; c++) {
      const cell = sheet.getCell(r, c);
      cell.alignment = { horizontal: "center" };
      cell.dataValidation = {
        type: "list",
        allowBlank: true,
        formulae: [`"${OPTION_LETTERS.join(",")}"`],
      };
    }
  }

  return new Uint8Array(await workbook.xlsx.writeBuffer());
}
