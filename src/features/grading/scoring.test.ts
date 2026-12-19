import { describe, expect, it } from "vitest";
import type { AnswerSheet, Exam, ScoringRules } from "@/types/exam";
import { defaultRules } from "./rules";
import {
  checkExam,
  checkSheet,
  hardestQuestions,
  resultStats,
  roundHalfUp,
  scoreToMark,
  sortResults,
  summarizeQuestions,
} from "./scoring";

const sheet = (id: string, name: string, className: string, answers: string[]): AnswerSheet => ({
  id,
  name,
  className,
  answers,
});

const budi = sheet("1", "Budi", "VII-B", ["A", "B", "C", "D"]);
const ani = sheet("2", "Ani", "VII-A", ["A", "C", "", "D"]);
const citra = sheet("3", "Citra", "VII-A", ["B", "C", "C", "X"]);
const exam: Exam = { answerKey: ["A", "B", "C", "D"], sheets: [budi, ani, citra] };
const standard = defaultRules(exam);
const rules = (over: Partial<ScoringRules>): ScoringRules => ({ ...standard, ...over });

describe("checkSheet", () => {
  it("scores 1 per correct answer and scales to 0–100", () => {
    const r = checkSheet(ani, exam.answerKey, standard);
    expect(r).toMatchObject({ correct: 2, wrong: 1, blank: 1, score: 2, maxScore: 4, mark: 50 });
    expect(r.passed).toBeNull();
    expect(r.answers.map((a) => a.status)).toEqual(["correct", "wrong", "blank", "correct"]);
  });

  it("counts an unknown mark as wrong", () => {
    const r = checkSheet(citra, exam.answerKey, standard);
    expect(r.answers[3]).toMatchObject({ answer: "X", status: "wrong" });
  });

  it("applies +4 / −1 / 0", () => {
    const r = checkSheet(ani, exam.answerKey, rules({ correctPoints: 4, wrongPoints: -1 }));
    expect(r).toMatchObject({ score: 7, maxScore: 16, mark: 44 });
  });

  it("applies the correction for guessing with the option count", () => {
    const five = checkSheet(ani, exam.answerKey, rules({ guessCorrection: true, optionCount: 5 }));
    expect(five.score).toBe(1.75);
    const four = checkSheet(ani, exam.answerKey, rules({ guessCorrection: true, optionCount: 4 }));
    expect(four.score).toBe(1.67);
  });

  it("weights questions, including the penalty", () => {
    const r = checkSheet(
      ani,
      exam.answerKey,
      rules({ wrongPoints: -1, questionWeights: [1, 2, 1, 2] }),
    );
    // correct 1 + 2, wrong −2 on question 2, blank 0
    expect(r).toMatchObject({ score: 1, maxScore: 6, mark: 17 });
  });

  it("never goes below the minimum mark", () => {
    const r = checkSheet(citra, exam.answerKey, rules({ wrongPoints: -1, minMark: 10 }));
    expect(r.score).toBe(-2);
    expect(r.mark).toBe(10);
  });

  it("marks passing against the KKM", () => {
    const kkm = rules({ passingMark: 75 });
    expect(checkSheet(budi, exam.answerKey, kkm).passed).toBe(true);
    expect(checkSheet(ani, exam.answerKey, kkm).passed).toBe(false);
  });
});

describe("scoreToMark", () => {
  it("scales to the range and rounds to the decimals", () => {
    expect(scoreToMark(30, 40, rules({ maxMark: 100 }))).toBe(75);
    expect(scoreToMark(2, 3, rules({ maxMark: 10, decimals: 1 }))).toBe(6.7);
    expect(scoreToMark(2, 3, rules({ maxMark: 100, decimals: 2 }))).toBe(66.67);
  });
});

describe("roundHalfUp", () => {
  it("rounds .5 up despite floating-point error", () => {
    expect(roundHalfUp(2.5)).toBe(3);
    expect(roundHalfUp(1.15 * 10)).toBe(12);
    expect(roundHalfUp(1.005, 2)).toBe(1.01);
    expect(roundHalfUp(-1.5)).toBe(-2);
    expect(Object.is(roundHalfUp(-0.001, 1), 0)).toBe(true);
  });
});

describe("resultStats", () => {
  it("summarizes marks and passing", () => {
    const kkm = rules({ passingMark: 50 });
    expect(resultStats(checkExam(exam, kkm), kkm)).toEqual({
      count: 3,
      average: 58.3,
      highest: 100,
      lowest: 25,
      passed: 2,
    });
    expect(resultStats(checkExam(exam, standard), standard).passed).toBeNull();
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
    expect(sortResults(checkExam(exam, standard)).map((r) => r.name)).toEqual([
      "Ani",
      "Citra",
      "Budi",
    ]);
  });
});
