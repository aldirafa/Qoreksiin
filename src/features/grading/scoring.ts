import type {
  AnswerSheet,
  CheckedAnswer,
  Exam,
  OptionTally,
  QuestionSummary,
  ScoringRules,
  StudentResult,
} from "@/types/exam";

/** Points one answer earns under `rules`, for a question of the given weight. */
export function answerPoints(
  status: CheckedAnswer["status"],
  weight: number,
  rules: ScoringRules,
): number {
  if (status === "correct") return rules.correctPoints * weight;
  if (status === "blank") return rules.blankPoints * weight;
  if (rules.guessCorrection) return -(rules.correctPoints * weight) / (rules.optionCount - 1);
  return rules.wrongPoints * weight;
}

/** Points for answering every question correctly. */
export function maxScore(questionCount: number, rules: ScoringRules): number {
  let total = 0;
  for (let i = 0; i < questionCount; i++)
    total += rules.correctPoints * (rules.questionWeights[i] ?? 1);
  return total;
}

/**
 * Scales a score to the mark range: a full score gives `maxMark`, a score of 0 or less gives
 * `minMark`. Rounded half up to the rules' decimals.
 */
export function scoreToMark(score: number, max: number, rules: ScoringRules): number {
  const share = max > 0 ? Math.min(1, Math.max(0, score / max)) : 0;
  return roundHalfUp(rules.minMark + (rules.maxMark - rules.minMark) * share, rules.decimals);
}

/** Checks one sheet against the key and marks it under `rules`. */
export function checkSheet(
  sheet: AnswerSheet,
  answerKey: Exam["answerKey"],
  rules: ScoringRules,
): StudentResult {
  const answers: CheckedAnswer[] = answerKey.map((key, i) => {
    const answer = sheet.answers[i] ?? "";
    const status = answer === "" ? "blank" : answer === key ? "correct" : "wrong";
    const points = roundHalfUp(answerPoints(status, rules.questionWeights[i] ?? 1, rules), 2);
    return { questionNumber: i + 1, answer, key, status, points };
  });

  const count = (status: CheckedAnswer["status"]) =>
    answers.filter((a) => a.status === status).length;

  const score = roundHalfUp(
    answers.reduce(
      (sum, a, q) => sum + answerPoints(a.status, rules.questionWeights[q] ?? 1, rules),
      0,
    ),
    2,
  );
  const max = maxScore(answerKey.length, rules);
  const mark = scoreToMark(score, max, rules);

  return {
    id: sheet.id,
    name: sheet.name,
    className: sheet.className,
    correct: count("correct"),
    wrong: count("wrong"),
    blank: count("blank"),
    score,
    maxScore: max,
    mark,
    passed: rules.passingMark === null ? null : mark >= rules.passingMark,
    answers,
  };
}

export function checkExam(exam: Exam, rules: ScoringRules): StudentResult[] {
  return exam.sheets.map((sheet) => checkSheet(sheet, exam.answerKey, rules));
}

export interface ResultStats {
  count: number;
  average: number;
  highest: number;
  lowest: number;
  /** Null when the rules have no passing mark. */
  passed: number | null;
}

/** Class statistics; the average is rounded to the rules' decimals plus one. */
export function resultStats(results: StudentResult[], rules: ScoringRules): ResultStats {
  const marks = results.map((r) => r.mark);
  const total = marks.reduce((a, b) => a + b, 0);
  return {
    count: results.length,
    average: results.length ? roundHalfUp(total / results.length, rules.decimals + 1) : 0,
    highest: results.length ? Math.max(...marks) : 0,
    lowest: results.length ? Math.min(...marks) : 0,
    passed: rules.passingMark === null ? null : results.filter((r) => r.passed).length,
  };
}

/**
 * Rounds .5 away from zero to `decimals` places, avoiding floating-point drift such as
 * 1.005 × 100 = 100.49999.
 */
export function roundHalfUp(value: number, decimals = 0): number {
  const factor = 10 ** decimals;
  const scaled = Number((Math.abs(value) * factor).toPrecision(12));
  const rounded = Math.round(scaled) / factor;
  return value < 0 && rounded !== 0 ? -rounded : rounded;
}

/** Per-question summary for every question, in question order. */
export function summarizeQuestions(exam: Exam): QuestionSummary[] {
  const total = exam.sheets.length;

  return exam.answerKey.map((key, q) => {
    const byOption = new Map<string, string[]>();
    let blankCount = 0;

    for (const sheet of exam.sheets) {
      const answer = sheet.answers[q] ?? "";
      if (answer === "") {
        blankCount += 1;
        continue;
      }
      const names = byOption.get(answer) ?? [];
      names.push(sheet.name);
      byOption.set(answer, names);
    }

    const options: OptionTally[] = [...byOption]
      .map(([option, students]) => ({
        option,
        count: students.length,
        students: students.sort((a, b) => a.localeCompare(b, "id")),
      }))
      .sort((a, b) => a.option.localeCompare(b.option));

    const correctCount = byOption.get(key)?.length ?? 0;

    return {
      questionNumber: q + 1,
      key,
      correctCount,
      correctPercent: total > 0 ? Math.round((correctCount / total) * 1000) / 10 : 0,
      options,
      blankCount,
    };
  });
}

/** The `count` questions with the fewest correct answers, hardest first. */
export function hardestQuestions(summaries: QuestionSummary[], count: number): QuestionSummary[] {
  return summaries
    .slice()
    .sort((a, b) => a.correctCount - b.correctCount || a.questionNumber - b.questionNumber)
    .slice(0, count);
}

/** Sorts results by class, then by name, using Indonesian collation. */
export function sortResults(results: StudentResult[]): StudentResult[] {
  return results
    .slice()
    .sort(
      (a, b) =>
        a.className.localeCompare(b.className, "id", { numeric: true }) ||
        a.name.localeCompare(b.name, "id"),
    );
}
