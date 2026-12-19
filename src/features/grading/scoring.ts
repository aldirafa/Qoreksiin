import type {
  AnswerSheet,
  CheckedAnswer,
  Exam,
  OptionTally,
  QuestionSummary,
  StudentResult,
} from "@/types/exam";

/** Checks one sheet against the key: 1 point per correct answer, wrong and blank 0. */
export function checkSheet(
  sheet: AnswerSheet,
  answerKey: Exam["answerKey"],
  weightingFactor = 1,
): StudentResult {
  const answers: CheckedAnswer[] = answerKey.map((key, i) => {
    const answer = sheet.answers[i] ?? "";
    const status = answer === "" ? "blank" : answer === key ? "correct" : "wrong";
    return { questionNumber: i + 1, answer, key, status };
  });

  const count = (status: CheckedAnswer["status"]) =>
    answers.filter((a) => a.status === status).length;
  const correct = count("correct");

  return {
    id: sheet.id,
    name: sheet.name,
    className: sheet.className,
    correct,
    wrong: count("wrong"),
    blank: count("blank"),
    rawMark: correct,
    weightedMark: roundHalfUp(correct * weightingFactor),
    answers,
  };
}

export function checkExam(exam: Exam, weightingFactor = 1): StudentResult[] {
  return exam.sheets.map((sheet) => checkSheet(sheet, exam.answerKey, weightingFactor));
}

/** Rounds .5 up, avoiding floating-point drift such as 2.675 × 100 = 267.49999. */
export function roundHalfUp(value: number): number {
  return Math.round(Number(value.toPrecision(12)));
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
