import { describe, expect, it } from "vitest";
import type { AnswerSheet, Exam } from "@/types/exam";
import {
  checkExam,
  checkSheet,
  hardestQuestions,
  roundHalfUp,
  sortResults,
  summarizeQuestions,
} from "./scoring";

const budi: AnswerSheet = {
  id: "1",
  name: "Budi",
  className: "VII-B",
  answers: ["A", "B", "C", "D"],
};
const ani: AnswerSheet = { id: "2", name: "Ani", className: "VII-A", answers: ["A", "C", "", "D"] };
const citra: AnswerSheet = {
  id: "3",
  name: "Citra",
  className: "VII-A",
  answers: ["B", "C", "C", "X"],
};
const exam: Exam = { answerKey: ["A", "B", "C", "D"], sheets: [budi, ani, citra] };

describe("checkSheet", () => {
  it("scores 1 per correct answer and 0 for wrong or blank", () => {
    const r = checkSheet(ani, exam.answerKey);
    expect(r).toMatchObject({ correct: 2, wrong: 1, blank: 1, rawMark: 2, weightedMark: 2 });
    expect(r.answers.map((a) => a.status)).toEqual(["correct", "wrong", "blank", "correct"]);
  });

  it("counts an unknown mark as wrong", () => {
    const r = checkSheet(citra, exam.answerKey);
    expect(r.answers[3]).toMatchObject({ answer: "X", status: "wrong" });
  });

  it("applies the weighting factor with half-up rounding", () => {
    expect(checkSheet(ani, exam.answerKey, 2.5).weightedMark).toBe(5);
    expect(checkSheet(citra, exam.answerKey, 2.5).weightedMark).toBe(3);
  });
});

describe("roundHalfUp", () => {
  it("rounds .5 up despite floating-point error", () => {
    expect(roundHalfUp(2.5)).toBe(3);
    expect(roundHalfUp(1.15 * 10)).toBe(12);
  });
});

describe("summarizeQuestions", () => {
  const summaries = summarizeQuestions(exam);

  it("tallies options, correct share and blanks", () => {
    expect(summaries[1]).toMatchObject({ correctCount: 1, correctPercent: 33.3, blankCount: 0 });
    expect(summaries[1]?.options).toEqual([
      { option: "B", count: 1, students: ["Budi"] },
      { option: "C", count: 2, students: ["Ani", "Citra"] },
    ]);
    expect(summaries[2]).toMatchObject({ correctCount: 2, blankCount: 1 });
  });

  it("finds the hardest questions, ties broken by number", () => {
    expect(hardestQuestions(summaries, 2).map((s) => s.questionNumber)).toEqual([2, 1]);
  });
});

describe("sortResults", () => {
  it("sorts by class then name", () => {
    expect(sortResults(checkExam(exam)).map((r) => r.name)).toEqual(["Ani", "Citra", "Budi"]);
  });
});
