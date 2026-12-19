import type { ExamObjectives } from "./objectives";

/** Answer options of a traditional single-answer MCQ. Four (A–D) or five (A–E) are used. */
export const OPTION_LETTERS = ["A", "B", "C", "D", "E"] as const;

export type OptionLetter = (typeof OPTION_LETTERS)[number];

/** One student's answer sheet. */
export interface AnswerSheet {
  /** Unique within the exam; stays the same while the exam is open. */
  id: string;
  /** Student's full name. */
  name: string;
  /** Class the student belongs to (e.g. "VII-A"). Empty when the source has no class column. */
  className: string;
  /**
   * Attendance number (nomor absen) in the class, 1–99, when known (from a saved class list).
   * Blank answer sheets are matched to students by it.
   */
  absen?: number;
  /**
   * The chosen option for each question, in order. An empty string means the question was left
   * blank; any other value that is not an option letter is kept as is and counts as wrong.
   * Length equals `Exam.answerKey.length`.
   */
  answers: string[];
}

/** An MCQ exam: its answer key and the answer sheets to check against it. */
export interface Exam {
  /** Correct option for each question, in order. */
  answerKey: OptionLetter[];
  /** Answer sheets, in the order they were read. */
  sheets: AnswerSheet[];
}

/** One question of one student's checked sheet. */
export interface CheckedAnswer {
  /** 1-based question number. */
  questionNumber: number;
  /** The student's answer, "" when blank. */
  answer: string;
  /** The correct option. */
  key: OptionLetter;
  status: "correct" | "wrong" | "blank";
  /** Points this answer earned under the scoring rules. */
  points: number;
}

/** One student's checked sheet with its marks. */
export interface StudentResult {
  /** The `AnswerSheet.id` this result was checked from. */
  id: string;
  name: string;
  className: string;
  correct: number;
  wrong: number;
  blank: number;
  /** Points earned under the scoring rules; can be negative with a penalty for wrong answers. */
  score: number;
  /** Points for answering every question correctly. */
  maxScore: number;
  /** Final mark: `score` scaled to the rules' mark range and rounded. */
  mark: number;
  /** Whether `mark` reaches the passing mark (KKM), or null when the exam has none. */
  passed: boolean | null;
  answers: CheckedAnswer[];
}

/** How a sheet is turned into a score and a final mark. */
export interface ScoringRules {
  /** Options per question: 4 (A–D) or 5 (A–E). Answers beyond them count as wrong. */
  optionCount: 4 | 5;
  /** Points for a correct answer, multiplied by the question's weight. */
  correctPoints: number;
  /** Points for a wrong answer (usually 0 or negative), multiplied by the question's weight. */
  wrongPoints: number;
  /** Points for a blank answer, multiplied by the question's weight. */
  blankPoints: number;
  /**
   * Correction for guessing: a wrong answer costs `weight / (optionCount − 1)` and
   * `wrongPoints` is ignored. Score = correct − wrong ÷ (n − 1).
   */
  guessCorrection: boolean;
  /** Weight of each question, in order; 1 when missing. */
  questionWeights: number[];
  /** The final mark runs from `minMark` (score 0 or less) to `maxMark` (full score). */
  minMark: number;
  maxMark: number;
  /** Decimal places of the final mark (rounded half up). */
  decimals: 0 | 1 | 2;
  /** Passing mark (KKM/KKTP), or null for marks only. */
  passingMark: number | null;
}

/** How many students chose an option of one question, and who. */
export interface OptionTally {
  option: string;
  count: number;
  /** Names, sorted alphabetically. */
  students: string[];
}

/** Per-question summary used to find the hardest questions. */
export interface QuestionSummary {
  /** 1-based question number. */
  questionNumber: number;
  key: OptionLetter;
  correctCount: number;
  /** Share of all students who answered correctly, 0–100, one decimal. */
  correctPercent: number;
  /** Options chosen by at least one student, sorted by option. Blank answers are not included. */
  options: OptionTally[];
  blankCount: number;
}

/**
 * A saved exam as the teacher edits it. Unlike `Exam`, the answer key may still be incomplete or
 * hold invalid values while it is typed; `toGradableExam` turns it into an `Exam` once it is valid.
 */
export interface ExamDocument {
  id: string;
  title: string;
  /** Subject, e.g. "IPA". May be empty. */
  subject: string;
  /** Date the test was taken, as `YYYY-MM-DD`. May be empty. */
  date: string;
  /** ISO timestamps. */
  createdAt: string;
  updatedAt: string;
  /** One entry per question: an option letter, "" while not filled in, or an invalid value. */
  answerKey: string[];
  /** Answer sheets; each has one answer per question. */
  sheets: AnswerSheet[];
  /** Last valid scoring rules. */
  rules: ScoringRules;
  /** Codes printed on answer sheets (LJK) made for this exam; absent until sheets are printed. */
  ljk?: LjkCodes;
  /** Learning objectives (TP) measured by the questions; absent until the teacher adds them. */
  objectives?: ExamObjectives;
}

/** Identifies printed answer sheets: a tag for the exam and a number per student. */
export interface LjkCodes {
  /** 1–63, printed on every sheet so sheets of another exam are noticed. */
  tag: number;
  /** Student number by `AnswerSheet.id`, 1–511. */
  codes: Record<string, number>;
}

/** What the saved-exam list shows for one exam, without its answers. */
export interface ExamSummary {
  id: string;
  title: string;
  subject: string;
  date: string;
  updatedAt: string;
  questionCount: number;
  studentCount: number;
  /** Class names used in the exam, sorted. */
  classNames: string[];
}
