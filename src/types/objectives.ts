/** A learning objective (tujuan pembelajaran, TP) of the Kurikulum Merdeka. */
export interface LearningObjective {
  id: string;
  /** Short code the teacher uses, e.g. "TP 7.1". */
  code: string;
  description: string;
}

/**
 * Upper bounds (in percent) of the first three achievement levels: up to `[0]` needs guidance,
 * up to `[1]` fair, up to `[2]` good, above it very good.
 */
export type AchievementBands = [number, number, number];

/** The learning objectives an exam measures, and which question measures which. */
export interface ExamObjectives {
  list: LearningObjective[];
  /** Objective id of each question, "" when the question has none. Length = question count. */
  byQuestion: string[];
  /** Share of an objective's points a student needs to reach it, in percent; null follows KKM. */
  threshold: number | null;
  bands: AchievementBands;
}

/** A saved set of learning objectives for one subject (bank TP), reused across exams. */
export interface ObjectiveBank {
  id: string;
  /** Subject, e.g. "IPA". */
  subject: string;
  /** Grade or phase, e.g. "Kelas 7" or "Fase D". May be empty. */
  label: string;
  objectives: LearningObjective[];
  /** ISO timestamps. */
  createdAt: string;
  updatedAt: string;
}
