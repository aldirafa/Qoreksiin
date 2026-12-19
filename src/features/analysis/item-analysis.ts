import { roundHalfUp } from "@/features/grading/scoring";
import { type Exam, OPTION_LETTERS, type OptionLetter } from "@/types/exam";

/**
 * Item analysis (analisis butir soal) with classical test theory, as in ANATES. Every question
 * counts as right (1) or wrong (0); point systems and weights of the scoring rules are not used,
 * because the indices are defined on right/wrong answers.
 */

/** Below this many students, upper and lower groups are halves instead of 27%. */
export const SMALL_GROUP_LIMIT = 30;
/** Share of students in the upper and lower groups. */
export const GROUP_SHARE = 0.27;
/** A distractor works when at least this share of all students chose it. */
export const DISTRACTOR_MIN_SHARE = 0.05;
/** Below this many students, the results are flagged as unstable. */
export const FEW_STUDENTS = 10;

export type DifficultyLevel = "hard" | "medium" | "easy";
export type DiscriminationLevel = "excellent" | "good" | "fair" | "poor" | "negative";
export type Recommendation = "accept" | "revise" | "discard";
export type ReliabilityLevel = "high" | "fair" | "low";

/**
 * - `works`: chosen by at least 5% and not more by the upper group than by the lower one.
 * - `rarelyChosen`: chosen by fewer than 5%.
 * - `attractsUpper`: chosen more by the upper group than by the lower one.
 */
export type DistractorStatus = "works" | "rarelyChosen" | "attractsUpper";

export type RevisionReason = "fairDiscrimination" | "tooHard" | "tooEasy" | "distractors";

export interface OptionStats {
  option: OptionLetter;
  isKey: boolean;
  count: number;
  /** Share of all students, 0–1. */
  share: number;
  upper: number;
  lower: number;
  /** Null for the key. */
  status: DistractorStatus | null;
}

export interface ItemStats {
  /** 1-based question number. */
  question: number;
  key: OptionLetter;
  correct: number;
  /** Difficulty index p: share of students who answered correctly, 0–1. */
  difficulty: number;
  difficultyLevel: DifficultyLevel;
  /** Upper-group share correct minus lower-group share correct; null with fewer than 2 students. */
  discrimination: number | null;
  discriminationLevel: DiscriminationLevel | null;
  /** Point-biserial correlation with the total score; null when it is undefined. */
  pointBiserial: number | null;
  options: OptionStats[];
  blank: number;
  /** Answers that are not one of the options (e.g. "F" or E in an A–D test). */
  invalid: number;
  /** Null with fewer than 2 students. */
  recommendation: Recommendation | null;
  /** Why an item should be revised; empty otherwise. */
  reasons: RevisionReason[];
  /** Distractors that do not work, for the revision note. */
  weakDistractors: OptionLetter[];
}

export interface TestStats {
  students: number;
  questions: number;
  /** Students in each of the upper and lower groups. */
  groupSize: number;
  /** Whether the groups are halves because the class is small. */
  halves: boolean;
  /** Mean and population standard deviation of the number correct. */
  mean: number;
  sd: number;
  kr20: number | null;
  kr21: number | null;
  /** Level of KR-20 (or KR-21 when KR-20 is undefined). */
  reliability: ReliabilityLevel | null;
  fewStudents: boolean;
}

export interface ItemAnalysis {
  test: TestStats;
  items: ItemStats[];
}

export function difficultyLevel(p: number): DifficultyLevel {
  if (p < 0.3) return "hard";
  if (p <= 0.7) return "medium";
  return "easy";
}

export function discriminationLevel(d: number): DiscriminationLevel {
  if (d >= 0.4) return "excellent";
  if (d >= 0.3) return "good";
  if (d >= 0.2) return "fair";
  if (d >= 0) return "poor";
  return "negative";
}

export function reliabilityLevel(r: number): ReliabilityLevel {
  if (r >= 0.7) return "high";
  if (r >= 0.5) return "fair";
  return "low";
}

/**
 * - Discard: D < 0.20.
 * - Accept: D ≥ 0.30, p in 0.30–0.70 (0.20–0.80 when D ≥ 0.40), and every distractor works.
 * - Revise: anything else.
 */
export function recommend(
  p: number,
  d: number,
  distractorsWork: boolean,
): { recommendation: Recommendation; reasons: RevisionReason[] } {
  if (d < 0.2) return { recommendation: "discard", reasons: [] };
  const reasons: RevisionReason[] = [];
  if (d < 0.3) reasons.push("fairDiscrimination");
  const [lo, hi] = d >= 0.4 ? [0.2, 0.8] : [0.3, 0.7];
  if (p < lo) reasons.push("tooHard");
  if (p > hi) reasons.push("tooEasy");
  if (!distractorsWork) reasons.push("distractors");
  return { recommendation: reasons.length === 0 ? "accept" : "revise", reasons };
}

function groupSize(n: number): { size: number; halves: boolean } {
  if (n < SMALL_GROUP_LIMIT) return { size: Math.floor(n / 2), halves: true };
  return { size: Math.max(1, Math.round(n * GROUP_SHARE)), halves: false };
}

const round = (value: number) => roundHalfUp(value, 4);

/** Analyzes every question of `exam` for options A–D (`optionCount` 4) or A–E (5). */
export function analyzeItems(exam: Exam, optionCount: 4 | 5): ItemAnalysis {
  const k = exam.answerKey.length;
  const n = exam.sheets.length;
  const options = OPTION_LETTERS.slice(0, optionCount);

  const right = exam.sheets.map((s) => exam.answerKey.map((key, q) => s.answers[q] === key));
  const totals = right.map((r) => r.filter(Boolean).length);

  const mean = n > 0 ? totals.reduce((a, b) => a + b, 0) / n : 0;
  const variance = n > 0 ? totals.reduce((a, x) => a + (x - mean) ** 2, 0) / n : 0;
  const sd = Math.sqrt(variance);

  // Rank by number correct; ties keep the order of the sheets, so results are repeatable.
  const order = totals.map((total, i) => ({ total, i })).sort((a, b) => b.total - a.total);
  const { size, halves } = groupSize(n);
  const upper = order.slice(0, size).map((x) => x.i);
  const lower = order.slice(n - size).map((x) => x.i);
  const hasGroups = size > 0;

  const answerOf = (i: number, q: number) => exam.sheets[i]?.answers[q] ?? "";
  let sumPq = 0;

  const items: ItemStats[] = exam.answerKey.map((key, q) => {
    const correctIdx = right.flatMap((r, i) => (r[q] ? [i] : []));
    const correct = correctIdx.length;
    const p = n > 0 ? correct / n : 0;
    sumPq += p * (1 - p);

    let discrimination: number | null = null;
    if (hasGroups) {
      const pu = upper.filter((i) => right[i]?.[q]).length / size;
      const pl = lower.filter((i) => right[i]?.[q]).length / size;
      discrimination = round(pu - pl);
    }

    let pointBiserial: number | null = null;
    if (sd > 0 && correct > 0 && correct < n) {
      const meanCorrect = correctIdx.reduce((a, i) => a + (totals[i] ?? 0), 0) / correct;
      pointBiserial = round(((meanCorrect - mean) / sd) * Math.sqrt(p / (1 - p)));
    }

    let blank = 0;
    let invalid = 0;
    for (let i = 0; i < n; i++) {
      const a = answerOf(i, q);
      if (a === "") blank++;
      else if (!(options as readonly string[]).includes(a)) invalid++;
    }

    const optionStats: OptionStats[] = options.map((option) => {
      const chose = (i: number) => answerOf(i, q) === option;
      const count = exam.sheets.filter((_, i) => chose(i)).length;
      const up = upper.filter(chose).length;
      const low = lower.filter(chose).length;
      const share = n > 0 ? count / n : 0;
      const isKey = option === key;
      let status: DistractorStatus | null = null;
      if (!isKey) {
        if (share < DISTRACTOR_MIN_SHARE) status = "rarelyChosen";
        else if (hasGroups && up > low) status = "attractsUpper";
        else status = "works";
      }
      return { option, isKey, count, share: round(share), upper: up, lower: low, status };
    });

    const weakDistractors = optionStats
      .filter((o) => o.status !== null && o.status !== "works")
      .map((o) => o.option);
    const verdict =
      discrimination === null ? null : recommend(p, discrimination, weakDistractors.length === 0);

    return {
      question: q + 1,
      key,
      correct,
      difficulty: round(p),
      difficultyLevel: difficultyLevel(p),
      discrimination,
      discriminationLevel: discrimination === null ? null : discriminationLevel(discrimination),
      pointBiserial,
      options: optionStats,
      blank,
      invalid,
      recommendation: verdict?.recommendation ?? null,
      reasons: verdict?.reasons ?? [],
      weakDistractors,
    };
  });

  const canKr = k > 1 && variance > 0;
  const kr20 = canKr ? round((k / (k - 1)) * (1 - sumPq / variance)) : null;
  const kr21 = canKr ? round((k / (k - 1)) * (1 - (mean * (k - mean)) / (k * variance))) : null;
  const r = kr20 ?? kr21;

  return {
    test: {
      students: n,
      questions: k,
      groupSize: size,
      halves,
      mean: round(mean),
      sd: round(sd),
      kr20,
      kr21,
      reliability: r === null ? null : reliabilityLevel(r),
      fewStudents: n < FEW_STUDENTS,
    },
    items,
  };
}

/** How many items fall into each recommendation. */
export function countRecommendations(items: readonly ItemStats[]): Record<Recommendation, number> {
  const counts: Record<Recommendation, number> = { accept: 0, revise: 0, discard: 0 };
  for (const item of items) if (item.recommendation) counts[item.recommendation]++;
  return counts;
}
