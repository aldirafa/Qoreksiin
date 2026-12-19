import { initialRules } from "@/features/grading/rules";
import {
  type AnswerSheet,
  type Exam,
  type ExamDocument,
  type ExamSummary,
  OPTION_LETTERS,
  type OptionLetter,
} from "@/types/exam";

/** Most questions an exam can have. */
export const MAX_QUESTIONS = 200;

/** Characters that mean "left blank" when answers are typed as one string. */
const BLANK_CHARS = new Set(["-", ".", "_", " "]);
/** How a blank answer is written in an answer string. */
export const BLANK_CHAR = "-";

export function newId(): string {
  return (
    globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
}

export function isOption(value: string): value is OptionLetter {
  return (OPTION_LETTERS as readonly string[]).includes(value);
}

/** Today's date as `YYYY-MM-DD` in local time. */
export function today(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Normalizes one typed answer: upper case, blank marks become "". */
export function normalizeAnswer(value: string): string {
  const v = value.trim().toUpperCase();
  return v === "" || BLANK_CHARS.has(v) || v === "–" || v === "—" ? "" : v;
}

/**
 * Reads answers typed as one string, one character per question: "ABCD-A" (`-`, `.`, `_` or a
 * space for a blank). The result has exactly `count` answers; missing ones are blank and extra
 * characters are dropped.
 */
export function parseAnswerString(text: string, count: number): string[] {
  const chars = [...text];
  return Array.from({ length: count }, (_, i) => normalizeAnswer(chars[i] ?? ""));
}

/**
 * Writes answers as one string for `parseAnswerString`. Blanks become `-`, values longer than one
 * character (only possible from a workbook) become `?`, and trailing blanks are left out.
 */
export function formatAnswerString(answers: readonly string[]): string {
  return answers
    .map((a) => (a === "" ? BLANK_CHAR : a.length > 1 ? "?" : a))
    .join("")
    .replace(/-+$/, "");
}

export function emptySheet(questionCount: number): AnswerSheet {
  return { id: newId(), name: "", className: "", answers: Array(questionCount).fill("") };
}

/** A sheet nobody has filled in yet; it is ignored when checking. */
export function isEmptySheet(sheet: AnswerSheet): boolean {
  return !sheet.name.trim() && !sheet.className.trim() && sheet.answers.every((a) => a === "");
}

function resize<T>(list: readonly T[], length: number, fill: T): T[] {
  return Array.from({ length }, (_, i) => list[i] ?? fill);
}

export interface NewDocument {
  title: string;
  subject?: string;
  date?: string;
  answerKey?: string[];
  sheets?: AnswerSheet[];
  questionCount?: number;
}

/** A new exam with the teacher's last scoring settings. */
export function createDocument(input: NewDocument, now = new Date()): ExamDocument {
  const count = input.answerKey?.length ?? input.questionCount ?? 0;
  const answerKey = resize(input.answerKey ?? [], count, "");
  const sheets = (input.sheets ?? []).map((s) => ({ ...s, answers: resize(s.answers, count, "") }));
  const stamp = now.toISOString();
  return {
    id: newId(),
    title: input.title,
    subject: input.subject ?? "",
    date: input.date ?? today(now),
    createdAt: stamp,
    updatedAt: stamp,
    answerKey,
    sheets,
    rules: initialRules({ answerKey, sheets }),
  };
}

/** Changes the number of questions; answers and weights beyond the new count are dropped. */
export function resizeQuestions(doc: ExamDocument, count: number): ExamDocument {
  const n = Math.max(0, Math.min(MAX_QUESTIONS, Math.trunc(count)));
  return {
    ...doc,
    answerKey: resize(doc.answerKey, n, ""),
    sheets: doc.sheets.map((s) => ({ ...s, answers: resize(s.answers, n, "") })),
    rules: { ...doc.rules, questionWeights: resize(doc.rules.questionWeights, n, 1) },
    ...(doc.objectives
      ? { objectives: { ...doc.objectives, byQuestion: resize(doc.objectives.byQuestion, n, "") } }
      : {}),
  };
}

/** Question numbers (1-based) above `count` that hold a key or an answer. */
export function questionsLostBy(doc: ExamDocument, count: number): number[] {
  const lost: number[] = [];
  for (let q = count; q < doc.answerKey.length; q++) {
    if (doc.answerKey[q] || doc.sheets.some((s) => s.answers[q])) lost.push(q + 1);
  }
  return lost;
}

/** Sets the answer key. A key that uses E switches the rules to five options. */
export function setAnswerKey(doc: ExamDocument, answerKey: string[]): ExamDocument {
  const optionCount = answerKey.includes("E") ? 5 : doc.rules.optionCount;
  return { ...doc, answerKey, rules: { ...doc.rules, optionCount } };
}

/**
 * A problem in an exam. `code` is an i18n key under `exams.issues`. Blocking issues stop the exam
 * from being checked; the others are shown so the teacher can fix them.
 */
export type ExamIssue =
  | { code: "noQuestions" }
  | { code: "keyMissing"; questions: number[] }
  | { code: "keyInvalid"; question: number; value: string }
  | { code: "noStudents" }
  | { code: "noName"; sheetId: string; row: number }
  | { code: "duplicateName"; sheetId: string; row: number; name: string }
  | { code: "answerInvalid"; sheetId: string; row: number; question: number; value: string };

const BLOCKING: ReadonlySet<ExamIssue["code"]> = new Set([
  "noQuestions",
  "keyMissing",
  "keyInvalid",
  "noStudents",
]);

export function isBlocking(issue: ExamIssue): boolean {
  return BLOCKING.has(issue.code);
}

/** Finds the problems in an exam, blocking ones first. Empty sheets are skipped. */
export function documentIssues(doc: ExamDocument): ExamIssue[] {
  const issues: ExamIssue[] = [];
  if (doc.answerKey.length === 0) issues.push({ code: "noQuestions" });

  const missing = doc.answerKey.flatMap((k, i) => (k === "" ? [i + 1] : []));
  if (missing.length > 0) issues.push({ code: "keyMissing", questions: missing });
  doc.answerKey.forEach((k, i) => {
    if (k !== "" && !isOption(k)) issues.push({ code: "keyInvalid", question: i + 1, value: k });
  });

  const filled = doc.sheets
    .map((s, i) => ({ sheet: s, row: i + 1 }))
    .filter((x) => !isEmptySheet(x.sheet));
  if (filled.length === 0) issues.push({ code: "noStudents" });

  const seen = new Set<string>();
  for (const { sheet, row } of filled) {
    const name = sheet.name.trim();
    if (!name) issues.push({ code: "noName", sheetId: sheet.id, row });
    else {
      const key = `${name.toLowerCase()}\u0000${sheet.className.trim().toLowerCase()}`;
      if (seen.has(key)) issues.push({ code: "duplicateName", sheetId: sheet.id, row, name });
      seen.add(key);
    }
    sheet.answers.forEach((a, q) => {
      if (a !== "" && !isOption(a)) {
        issues.push({ code: "answerInvalid", sheetId: sheet.id, row, question: q + 1, value: a });
      }
    });
  }
  return issues;
}

/**
 * The exam ready for checking, or null while it has a blocking issue. Empty sheets are left out
 * and a sheet without a name is called `unnamed(row)`.
 */
export function toGradableExam(doc: ExamDocument, unnamed: (row: number) => string): Exam | null {
  if (documentIssues(doc).some(isBlocking)) return null;
  const sheets = doc.sheets
    .map((s, i) => ({
      ...s,
      name: s.name.trim() || unnamed(i + 1),
      className: s.className.trim(),
    }))
    .filter((_, i) => !isEmptySheet(doc.sheets[i] as AnswerSheet));
  return { answerKey: doc.answerKey as OptionLetter[], sheets };
}

export function classNamesOf(sheets: readonly AnswerSheet[]): string[] {
  return [...new Set(sheets.map((s) => s.className.trim()).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "id", { numeric: true }),
  );
}

export function summarize(doc: ExamDocument): ExamSummary {
  return {
    id: doc.id,
    title: doc.title,
    subject: doc.subject,
    date: doc.date,
    updatedAt: doc.updatedAt,
    questionCount: doc.answerKey.length,
    studentCount: doc.sheets.filter((s) => !isEmptySheet(s)).length,
    classNames: classNamesOf(doc.sheets),
  };
}

/** Writes sorted question numbers compactly: [1, 2, 3, 5] → "1–3, 5". */
export function formatRanges(numbers: readonly number[]): string {
  const parts: string[] = [];
  let i = 0;
  while (i < numbers.length) {
    const start = numbers[i] as number;
    let end = start;
    while (numbers[i + 1] === end + 1) {
      end++;
      i++;
    }
    parts.push(end > start ? `${start}–${end}` : String(start));
    i++;
  }
  return parts.join(", ");
}
