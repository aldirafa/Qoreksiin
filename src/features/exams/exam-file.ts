import { defaultRules } from "@/features/grading/rules";
import { readObjectives } from "@/features/objectives/objectives";
import type { AnswerSheet, ExamDocument, LjkCodes, ScoringRules } from "@/types/exam";
import type { ExamObjectives } from "@/types/objectives";
import { MAX_QUESTIONS, newId, normalizeAnswer } from "./document";

/** Extension of exam files, without the dot. */
export const EXAM_FILE_EXTENSION = "qoreksiin";
const FORMAT = "qoreksiin.exam";
const VERSION = 1;

/** Largest exam file accepted, in bytes. */
export const MAX_EXAM_FILE_SIZE = 20 * 1024 * 1024;

/** A problem with an exam file. `code` is an i18n key under `exams.fileErrors`. */
export class ExamFileError extends Error {
  constructor(readonly code: "notExamFile" | "newerVersion" | "invalid" | "tooLarge") {
    super(code);
    this.name = "ExamFileError";
  }
}

/** Writes an exam as JSON. The same text is stored in the database. */
export function serializeExam(doc: ExamDocument): string {
  const { id, ...exam } = doc;
  return JSON.stringify({ format: FORMAT, version: VERSION, id, exam });
}

type Json = Record<string, unknown>;

const isObject = (v: unknown): v is Json =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback);
const num = (v: unknown, fallback: number): number =>
  typeof v === "number" && Number.isFinite(v) ? v : fallback;

function readRules(raw: unknown, base: ScoringRules, questionCount: number): ScoringRules {
  if (!isObject(raw)) return base;
  const weights = Array.isArray(raw.questionWeights) ? raw.questionWeights : [];
  const passing = raw.passingMark;
  const decimals = raw.decimals;
  return {
    optionCount: raw.optionCount === 5 ? 5 : raw.optionCount === 4 ? 4 : base.optionCount,
    correctPoints: num(raw.correctPoints, base.correctPoints),
    wrongPoints: num(raw.wrongPoints, base.wrongPoints),
    blankPoints: num(raw.blankPoints, base.blankPoints),
    guessCorrection: typeof raw.guessCorrection === "boolean" ? raw.guessCorrection : false,
    questionWeights: Array.from({ length: questionCount }, (_, i) => num(weights[i], 1)),
    minMark: num(raw.minMark, base.minMark),
    maxMark: num(raw.maxMark, base.maxMark),
    decimals: decimals === 1 || decimals === 2 ? decimals : 0,
    passingMark:
      typeof passing === "number" && Number.isFinite(passing) ? passing : base.passingMark,
  };
}

/**
 * Reads an exam written by `serializeExam`. With `keepIds` the exam and sheets keep their ids
 * (loading from the database); otherwise they get new ones, so an imported file never replaces an
 * exam that is already saved.
 */
export function parseExam(text: string, { keepIds = false } = {}): ExamDocument {
  let root: unknown;
  try {
    root = JSON.parse(text);
  } catch {
    throw new ExamFileError("notExamFile");
  }
  if (!isObject(root) || root.format !== FORMAT) throw new ExamFileError("notExamFile");
  if (typeof root.version !== "number" || root.version > VERSION) {
    throw new ExamFileError("newerVersion");
  }
  const exam = root.exam;
  if (!isObject(exam) || !Array.isArray(exam.answerKey) || !Array.isArray(exam.sheets)) {
    throw new ExamFileError("invalid");
  }
  if (exam.answerKey.length > MAX_QUESTIONS) throw new ExamFileError("invalid");

  const answerKey = exam.answerKey.map((k) => normalizeAnswer(str(k)));
  const count = answerKey.length;
  // Sheet ids change on import, so remember which new id each old one became.
  const renamed = new Map<string, string>();
  const sheets: AnswerSheet[] = exam.sheets.filter(isObject).map((s) => {
    const answers = Array.isArray(s.answers) ? s.answers : [];
    const id = keepIds && typeof s.id === "string" ? s.id : newId();
    if (typeof s.id === "string") renamed.set(s.id, id);
    const absen = s.absen;
    return {
      id,
      name: str(s.name),
      className: str(s.className),
      ...(typeof absen === "number" && Number.isInteger(absen) && absen >= 1 && absen <= 99
        ? { absen }
        : {}),
      answers: Array.from({ length: count }, (_, i) => normalizeAnswer(str(answers[i]))),
    };
  });

  const now = new Date().toISOString();
  return {
    id: keepIds && typeof root.id === "string" ? root.id : newId(),
    title: str(exam.title),
    subject: str(exam.subject),
    date: str(exam.date),
    createdAt: str(exam.createdAt, now),
    updatedAt: str(exam.updatedAt, now),
    answerKey,
    sheets,
    rules: readRules(exam.rules, defaultRules({ answerKey, sheets }), count),
    ...readLjk(exam.ljk, renamed),
    ...withObjectives(readObjectives(exam.objectives, count)),
  };
}

function withObjectives(objectives: ExamObjectives | undefined): { objectives?: ExamObjectives } {
  return objectives ? { objectives } : {};
}

function readLjk(raw: unknown, renamed: Map<string, string>): { ljk?: LjkCodes } {
  if (!isObject(raw) || typeof raw.tag !== "number" || !isObject(raw.codes)) return {};
  const codes: Record<string, number> = {};
  for (const [oldId, code] of Object.entries(raw.codes)) {
    const id = renamed.get(oldId);
    if (id && typeof code === "number" && Number.isInteger(code) && code > 0) codes[id] = code;
  }
  return { ljk: { tag: raw.tag, codes } };
}

/** Reads an exam file the teacher picked. */
export async function readExamFile(file: File): Promise<ExamDocument> {
  if (file.size > MAX_EXAM_FILE_SIZE) throw new ExamFileError("tooLarge");
  return parseExam(await file.text());
}
