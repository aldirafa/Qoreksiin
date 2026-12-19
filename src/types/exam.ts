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
  /** Number of correct answers (1 point each, wrong and blank 0). */
  rawMark: number;
  /** `rawMark × weightingFactor`, rounded half up to an integer. */
  weightedMark: number;
  answers: CheckedAnswer[];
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
