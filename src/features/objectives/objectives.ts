import { newId } from "@/features/exams/document";
import type { ScoringRules, StudentResult } from "@/types/exam";
import type { AchievementBands, ExamObjectives, LearningObjective } from "@/types/objectives";

/** Predicates of the default bands: 0–40, 41–65, 66–85, 86–100. */
export const DEFAULT_BANDS: AchievementBands = [40, 65, 85];
/** Threshold used when the exam has no KKM. */
export const FALLBACK_THRESHOLD = 75;

export type AchievementLevel = "needsGuidance" | "fair" | "good" | "veryGood";
export const LEVELS: AchievementLevel[] = ["needsGuidance", "fair", "good", "veryGood"];

export function emptyObjectives(questionCount: number): ExamObjectives {
  return {
    list: [],
    byQuestion: Array(questionCount).fill(""),
    threshold: null,
    bands: [...DEFAULT_BANDS],
  };
}

/**
 * Reads question numbers written as ranges: "1-5, 9", "1–5; 9", "1 s.d. 5", "1 sd 5". Returns the
 * sorted numbers, or null when a part is not a number or range within 1–`max`.
 */
export function parseRanges(text: string, max: number): number[] | null {
  const numbers = new Set<number>();
  const parts = text
    .replace(/\s*(?:s\.?\s*\/?\s*d\.?|sampai|to)\s*/gi, "-")
    .split(/[,;]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  for (const part of parts) {
    const m = /^(\d+)\s*(?:[-–—]\s*(\d+))?$/.exec(part);
    if (!m?.[1]) return null;
    const a = Number(m[1]);
    const b = m[2] ? Number(m[2]) : a;
    const [lo, hi] = a <= b ? [a, b] : [b, a];
    if (lo < 1 || hi > max) return null;
    for (let n = lo; n <= hi; n++) numbers.add(n);
  }
  return [...numbers].sort((x, y) => x - y);
}

/** Question numbers (1-based) of an objective. */
export function questionsOf(objectives: ExamObjectives, id: string): number[] {
  const list: number[] = [];
  objectives.byQuestion.forEach((o, i) => {
    if (o === id) list.push(i + 1);
  });
  return list;
}

/** Gives an objective exactly these questions; they leave any other objective. */
export function assignQuestions(
  objectives: ExamObjectives,
  id: string,
  numbers: readonly number[],
): ExamObjectives {
  const chosen = new Set(numbers);
  return {
    ...objectives,
    byQuestion: objectives.byQuestion.map((o, i) => (chosen.has(i + 1) ? id : o === id ? "" : o)),
  };
}

/** Removes an objective; its questions are left without one. */
export function removeObjective(objectives: ExamObjectives, id: string): ExamObjectives {
  return {
    ...objectives,
    list: objectives.list.filter((o) => o.id !== id),
    byQuestion: objectives.byQuestion.map((o) => (o === id ? "" : o)),
  };
}

/** Question numbers (1-based) without an objective. */
export function unassignedQuestions(objectives: ExamObjectives): number[] {
  const known = new Set(objectives.list.map((o) => o.id));
  const list: number[] = [];
  objectives.byQuestion.forEach((o, i) => {
    if (!known.has(o)) list.push(i + 1);
  });
  return list;
}

/**
 * Adds objectives (e.g. from a bank) that the exam does not have yet, by code; objectives already
 * there keep their questions.
 */
export function addObjectives(
  objectives: ExamObjectives,
  incoming: readonly Omit<LearningObjective, "id">[],
): ExamObjectives {
  const codes = new Set(objectives.list.map((o) => o.code.trim().toLowerCase()));
  const added = incoming
    .filter((o) => !codes.has(o.code.trim().toLowerCase()))
    .map((o) => ({ id: newId(), code: o.code.trim(), description: o.description.trim() }));
  return { ...objectives, list: [...objectives.list, ...added] };
}

/**
 * Reads objectives pasted one per line: "TP 7.1<TAB>Menjelaskan…", "TP1. Menjelaskan…",
 * "7.1 Menjelaskan…". A line without a recognisable code gets "TP n".
 */
export function parsePastedObjectives(text: string): Omit<LearningObjective, "id">[] {
  const result: Omit<LearningObjective, "id">[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.includes("\t")) {
      const cells = line
        .split("\t")
        .map((c) => c.trim())
        .filter(Boolean);
      const [first, ...rest] = cells;
      if (!first) continue;
      if (rest.length === 0) result.push({ code: `TP ${result.length + 1}`, description: first });
      else result.push({ code: first, description: rest.join(" ") });
      continue;
    }
    const m = /^((?:TP|KD|CP)?\s*[-.]?\s*\d+(?:\.\d+)*[a-z]?)[.):\-–]?\s+(.+)$/i.exec(line);
    if (m?.[1] && m[2]) {
      result.push({ code: m[1].replace(/\s+/g, " ").trim(), description: m[2].trim() });
    } else {
      result.push({ code: `TP ${result.length + 1}`, description: line });
    }
  }
  return result;
}

/** The threshold in force: the teacher's own, or the KKM as a share of the mark range. */
export function effectiveThreshold(objectives: ExamObjectives, rules: ScoringRules): number {
  if (objectives.threshold !== null) return objectives.threshold;
  if (rules.passingMark === null || rules.maxMark <= rules.minMark) return FALLBACK_THRESHOLD;
  const share = ((rules.passingMark - rules.minMark) / (rules.maxMark - rules.minMark)) * 100;
  return Math.round(Math.min(100, Math.max(0, share)) * 10) / 10;
}

export function levelOf(percent: number, bands: AchievementBands): AchievementLevel {
  if (percent <= bands[0]) return "needsGuidance";
  if (percent <= bands[1]) return "fair";
  if (percent <= bands[2]) return "good";
  return "veryGood";
}

/** Whether bands rise from 0 to 100. */
export function validBands(bands: AchievementBands): boolean {
  return bands[0] >= 0 && bands[0] < bands[1] && bands[1] < bands[2] && bands[2] < 100;
}

export interface StudentObjective {
  /** Weighted share of the objective's questions answered correctly, 0–100; null without any. */
  percent: number | null;
  achieved: boolean;
}

export interface ObjectiveRow {
  objective: LearningObjective;
  questions: number[];
  /** Mean of the students' percentages; null without students or questions. */
  average: number | null;
  level: AchievementLevel | null;
  achieved: number;
  notAchieved: number;
  /** Names of students who did not reach it, in result order. */
  notAchievedNames: string[];
}

export interface StudentObjectives {
  id: string;
  name: string;
  className: string;
  /** In the order of the objective list. */
  objectives: StudentObjective[];
  /** Codes of objectives not reached (for remedial). */
  remedial: string[];
}

export interface ObjectiveAnalysis {
  threshold: number;
  bands: AchievementBands;
  rows: ObjectiveRow[];
  students: StudentObjectives[];
  unassigned: number[];
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Achievement of each objective. A student's achievement is the weighted share of the objective's
 * questions they answered correctly (penalties for wrong answers do not apply); they reach it at
 * the threshold or above.
 */
export function analyzeObjectives(
  results: readonly StudentResult[],
  objectives: ExamObjectives,
  rules: ScoringRules,
): ObjectiveAnalysis {
  const threshold = effectiveThreshold(objectives, rules);
  const bands = validBands(objectives.bands) ? objectives.bands : DEFAULT_BANDS;
  const weight = (q: number) => rules.questionWeights[q - 1] ?? 1;
  const questionLists = objectives.list.map((o) => questionsOf(objectives, o.id));

  const students: StudentObjectives[] = results.map((r) => {
    const per = questionLists.map((questions): StudentObjective => {
      const total = questions.reduce((sum, q) => sum + weight(q), 0);
      if (questions.length === 0 || total <= 0) return { percent: null, achieved: false };
      const earned = questions.reduce(
        (sum, q) => sum + (r.answers[q - 1]?.status === "correct" ? weight(q) : 0),
        0,
      );
      const percent = round1((earned / total) * 100);
      return { percent, achieved: percent >= threshold };
    });
    return {
      id: r.id,
      name: r.name,
      className: r.className,
      objectives: per,
      remedial: objectives.list
        .filter((_, i) => per[i]?.percent !== null && !per[i]?.achieved)
        .map((o) => o.code),
    };
  });

  const rows: ObjectiveRow[] = objectives.list.map((objective, i) => {
    const values = students
      .map((s) => ({ s, v: s.objectives[i] }))
      .filter(
        (x): x is { s: StudentObjectives; v: StudentObjective & { percent: number } } =>
          x.v?.percent !== null && x.v?.percent !== undefined,
      );
    const average =
      values.length > 0
        ? round1(values.reduce((sum, x) => sum + x.v.percent, 0) / values.length)
        : null;
    const missed = values.filter((x) => !x.v.achieved);
    return {
      objective,
      questions: questionLists[i] ?? [],
      average,
      level: average === null ? null : levelOf(average, bands),
      achieved: values.length - missed.length,
      notAchieved: missed.length,
      notAchievedNames: missed.map((x) => x.s.name),
    };
  });

  return { threshold, bands, rows, students, unassigned: unassignedQuestions(objectives) };
}

/** Whether the exam's objectives are set up enough to analyze. */
export function hasObjectives(
  objectives: ExamObjectives | undefined,
): objectives is ExamObjectives {
  return !!objectives && objectives.list.some((o) => objectives.byQuestion.includes(o.id));
}

/** Reads stored objectives, or undefined when absent or malformed. */
export function readObjectives(raw: unknown, questionCount: number): ExamObjectives | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.list)) return undefined;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const list = r.list
    .filter((o): o is Record<string, unknown> => typeof o === "object" && o !== null)
    .map((o) => ({ id: str(o.id) || newId(), code: str(o.code), description: str(o.description) }));
  const byQuestion = Array.isArray(r.byQuestion) ? r.byQuestion : [];
  const bands = Array.isArray(r.bands) ? r.bands : [];
  const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
  const parsedBands: AchievementBands = [
    num(bands[0], DEFAULT_BANDS[0]),
    num(bands[1], DEFAULT_BANDS[1]),
    num(bands[2], DEFAULT_BANDS[2]),
  ];
  const threshold = r.threshold;
  return {
    list,
    byQuestion: Array.from({ length: questionCount }, (_, i) => str(byQuestion[i])),
    threshold:
      typeof threshold === "number" && threshold >= 0 && threshold <= 100 ? threshold : null,
    bands: validBands(parsedBands) ? parsedBands : [...DEFAULT_BANDS],
  };
}
