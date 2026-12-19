import { beforeEach, describe, expect, it } from "vitest";
import type { Exam } from "@/types/exam";
import {
  BUILT_IN_SYSTEMS,
  defaultRules,
  detectOptionCount,
  initialRules,
  samePoints,
  saveLastRules,
  setWeights,
  validateRules,
} from "./rules";

const exam: Exam = {
  answerKey: ["A", "B", "C"],
  sheets: [{ id: "1", name: "Ani", className: "", answers: ["A", "B", "D"] }],
};

describe("rules", () => {
  beforeEach(() => localStorage.clear());

  it("detects A–E from the key or the answers", () => {
    expect(detectOptionCount(exam)).toBe(4);
    expect(
      detectOptionCount({ ...exam, sheets: [{ ...exam.sheets[0], answers: ["E"] } as never] }),
    ).toBe(5);
  });

  it("accepts the defaults and rejects broken rules", () => {
    const base = defaultRules(exam);
    expect(validateRules(base, exam)).toEqual([]);
    expect(validateRules({ ...base, correctPoints: 0 }, exam)).toEqual([{ code: "correctPoints" }]);
    expect(validateRules({ ...base, minMark: 100, maxMark: 0 }, exam)).toContainEqual({
      code: "range",
    });
    expect(validateRules({ ...base, questionWeights: [1, -1, 1] }, exam)).toEqual([
      { code: "weight", question: 2 },
    ]);
    expect(validateRules({ ...base, questionWeights: [0, 0, 0] }, exam)).toEqual([
      { code: "noWeight" },
    ]);
    expect(validateRules({ ...base, passingMark: 120 }, exam)).toEqual([{ code: "passingMark" }]);
    expect(
      validateRules({ ...base, optionCount: 4 }, { ...exam, answerKey: ["A", "E", "C"] }),
    ).toEqual([{ code: "keyBeyondOptions", question: 2 }]);
  });

  it("sets a range of weights", () => {
    expect(setWeights([1, 1, 1, 1, 1], 5, 4, 2, 2)).toEqual([1, 2, 2, 2, 1]);
    expect(setWeights([], 3, 3, 9, 0.5)).toEqual([1, 1, 0.5]);
  });

  it("compares point systems, ignoring the wrong points under guess correction", () => {
    const guess = BUILT_IN_SYSTEMS[2];
    expect(samePoints(guess, { ...guess, wrongPoints: -3 })).toBe(true);
    expect(samePoints(BUILT_IN_SYSTEMS[0], BUILT_IN_SYSTEMS[3])).toBe(false);
  });

  it("remembers the last rules except the per-exam parts", () => {
    saveLastRules({
      ...defaultRules(exam),
      maxMark: 10,
      passingMark: 7,
      questionWeights: [3, 3, 3],
    });
    const next = initialRules(exam);
    expect(next).toMatchObject({ maxMark: 10, passingMark: 7, questionWeights: [1, 1, 1] });
  });
});
