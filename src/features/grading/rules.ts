import type { ScoringRules } from "@/types/exam";

/** What the rules need to know about an exam: its key and, for the option count, its answers. */
export interface RulesExam {
  answerKey: readonly string[];
  sheets: readonly { answers: readonly string[] }[];
}

/** The part of the rules that decides how many points an answer earns. */
export type PointSystem = Pick<
  ScoringRules,
  "correctPoints" | "wrongPoints" | "blankPoints" | "guessCorrection"
>;

/** Point systems offered out of the box. `id` is also the i18n key under `rules.presets`. */
export const BUILT_IN_SYSTEMS = [
  { id: "standard", correctPoints: 1, wrongPoints: 0, blankPoints: 0, guessCorrection: false },
  { id: "fourMinusOne", correctPoints: 4, wrongPoints: -1, blankPoints: 0, guessCorrection: false },
  {
    id: "guessCorrection",
    correctPoints: 1,
    wrongPoints: 0,
    blankPoints: 0,
    guessCorrection: true,
  },
  { id: "plusMinusOne", correctPoints: 1, wrongPoints: -1, blankPoints: 0, guessCorrection: false },
] as const satisfies readonly (PointSystem & { id: string })[];

export type BuiltInSystemId = (typeof BUILT_IN_SYSTEMS)[number]["id"];

/** A point system the teacher saved under their own name. */
export interface CustomSystem extends PointSystem {
  id: string;
  name: string;
}

export function samePoints(a: PointSystem, b: PointSystem): boolean {
  if (a.guessCorrection !== b.guessCorrection) return false;
  if (a.guessCorrection)
    return a.correctPoints === b.correctPoints && a.blankPoints === b.blankPoints;
  return (
    a.correctPoints === b.correctPoints &&
    a.wrongPoints === b.wrongPoints &&
    a.blankPoints === b.blankPoints
  );
}

/** 5 when the key or any answer uses E, else 4. */
export function detectOptionCount(exam: RulesExam): 4 | 5 {
  const usesE = exam.answerKey.includes("E") || exam.sheets.some((s) => s.answers.includes("E"));
  return usesE ? 5 : 4;
}

/** Standard rules: 1 point per correct answer, marks 0–100, no passing mark. */
export function defaultRules(exam: RulesExam): ScoringRules {
  return {
    optionCount: detectOptionCount(exam),
    correctPoints: 1,
    wrongPoints: 0,
    blankPoints: 0,
    guessCorrection: false,
    questionWeights: exam.answerKey.map(() => 1),
    minMark: 0,
    maxMark: 100,
    decimals: 0,
    passingMark: null,
  };
}

/** A problem that stops the rules from being used. `code` is an i18n key under `rules.errors`. */
export type RulesIssue =
  | { code: "correctPoints" }
  | { code: "range" }
  | { code: "weight"; question: number }
  | { code: "noWeight" }
  | { code: "passingMark" }
  | { code: "keyBeyondOptions"; question: number };

export function validateRules(rules: ScoringRules, exam: RulesExam): RulesIssue[] {
  const issues: RulesIssue[] = [];
  const finite = Number.isFinite;

  if (!(finite(rules.correctPoints) && rules.correctPoints > 0))
    issues.push({ code: "correctPoints" });
  if (!(finite(rules.wrongPoints) && finite(rules.blankPoints)))
    issues.push({ code: "correctPoints" });
  if (!(finite(rules.minMark) && finite(rules.maxMark) && rules.maxMark > rules.minMark)) {
    issues.push({ code: "range" });
  }

  const weights = exam.answerKey.map((_, i) => rules.questionWeights[i] ?? 1);
  const badWeight = weights.findIndex((w) => !(finite(w) && w >= 0));
  if (badWeight >= 0) issues.push({ code: "weight", question: badWeight + 1 });
  else if (!weights.some((w) => w > 0)) issues.push({ code: "noWeight" });

  if (
    rules.passingMark !== null &&
    !(
      finite(rules.passingMark) &&
      rules.passingMark >= rules.minMark &&
      rules.passingMark <= rules.maxMark
    )
  ) {
    issues.push({ code: "passingMark" });
  }

  if (rules.optionCount === 4) {
    const q = exam.answerKey.indexOf("E");
    if (q >= 0) issues.push({ code: "keyBeyondOptions", question: q + 1 });
  }

  return issues;
}

/** Sets the weight of questions `from`–`to` (1-based, inclusive) to `weight`. */
export function setWeights(
  weights: number[],
  questionCount: number,
  from: number,
  to: number,
  weight: number,
): number[] {
  const lo = Math.max(1, Math.min(from, to));
  const hi = Math.min(questionCount, Math.max(from, to));
  return Array.from({ length: questionCount }, (_, i) =>
    i + 1 >= lo && i + 1 <= hi ? weight : (weights[i] ?? 1),
  );
}

// ------------------------------------------------------------- remembered settings

const CUSTOM_KEY = "qoreksiin.pointSystems";
const LAST_KEY = "qoreksiin.lastRules";

/** Settings carried over to the next exam: everything that does not depend on its questions. */
export type RememberedRules = Omit<ScoringRules, "questionWeights" | "optionCount">;

function readJson<T>(key: string): T | null {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function loadCustomSystems(): CustomSystem[] {
  const list = readJson<CustomSystem[]>(CUSTOM_KEY);
  return Array.isArray(list) ? list.filter((s) => typeof s?.name === "string" && s.id) : [];
}

export function saveCustomSystems(systems: CustomSystem[]): void {
  globalThis.localStorage?.setItem(CUSTOM_KEY, JSON.stringify(systems));
}

export function loadLastRules(): RememberedRules | null {
  return readJson<RememberedRules>(LAST_KEY);
}

export function saveLastRules(rules: ScoringRules): void {
  const { questionWeights: _w, optionCount: _o, ...rest } = rules;
  globalThis.localStorage?.setItem(LAST_KEY, JSON.stringify(rest));
}

/** Default rules for `exam`, with the teacher's last settings applied when they are valid. */
export function initialRules(exam: RulesExam): ScoringRules {
  const base = defaultRules(exam);
  const last = loadLastRules();
  if (!last) return base;
  const merged: ScoringRules = { ...base, ...last };
  return validateRules(merged, exam).length === 0 ? merged : base;
}
