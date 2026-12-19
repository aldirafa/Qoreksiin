import { describe, expect, it } from "vitest";
import type { Exam } from "@/types/exam";
import {
  analyzeItems,
  countRecommendations,
  difficultyLevel,
  discriminationLevel,
  recommend,
  reliabilityLevel,
} from "./item-analysis";

const exam = (answers: string[]): Exam => ({
  answerKey: ["A", "B", "C", "D"],
  sheets: answers.map((a, i) => ({
    id: `s${i}`,
    name: `S${i + 1}`,
    className: "",
    answers: [...a],
  })),
});

// Totals: 4, 3, 2, 1, 0, 4. Six students, so the groups are halves of 3.
const SMALL = exam(["ABCD", "ABCA", "ABAA", "ACAB", "BCAB", "ABCD"]);

describe("analyzeItems", () => {
  const { test, items } = analyzeItems(SMALL, 4);

  it("works out the test statistics", () => {
    expect(test).toMatchObject({
      students: 6,
      questions: 4,
      groupSize: 3,
      halves: true,
      mean: 2.3333,
      sd: 1.4907,
      kr20: 0.8333,
      kr21: 0.75,
      reliability: "high",
      fewStudents: true,
    });
  });

  it("works out difficulty and discrimination", () => {
    expect(items.map((i) => i.difficulty)).toEqual([0.8333, 0.6667, 0.5, 0.3333]);
    expect(items.map((i) => i.discrimination)).toEqual([0.3333, 0.6667, 1, 0.6667]);
    expect(items[2]?.pointBiserial).toBe(0.8944);
  });

  it("checks each distractor", () => {
    const q1 = items[0];
    expect(q1?.options.map((o) => [o.option, o.count, o.upper, o.lower, o.status])).toEqual([
      ["A", 5, 3, 2, null],
      ["B", 1, 0, 1, "works"],
      ["C", 0, 0, 0, "rarelyChosen"],
      ["D", 0, 0, 0, "rarelyChosen"],
    ]);
    expect(q1?.recommendation).toBe("revise");
    expect(q1?.reasons).toEqual(["tooEasy", "distractors"]);
    expect(q1?.weakDistractors).toEqual(["C", "D"]);
  });

  it("flags a distractor chosen more by the upper group", () => {
    // Q1 key A; the two best students pick B.
    const e = exam(["BBCD", "BBCD", "ABCA", "AAAA", "ACAA", "DDDA"]);
    const b = analyzeItems(e, 4).items[0]?.options.find((o) => o.option === "B");
    expect(b?.status).toBe("attractsUpper");
  });

  it("counts blank and invalid answers apart from the options", () => {
    const e: Exam = {
      answerKey: ["A"],
      sheets: [
        { id: "1", name: "a", className: "", answers: [""] },
        { id: "2", name: "b", className: "", answers: ["E"] },
        { id: "3", name: "c", className: "", answers: ["A"] },
      ],
    };
    expect(analyzeItems(e, 4).items[0]).toMatchObject({ blank: 1, invalid: 1, correct: 1 });
  });

  it("uses 27% groups from 30 students", () => {
    const many = exam(Array.from({ length: 40 }, (_, i) => (i % 2 ? "ABCD" : "BCDA")));
    expect(analyzeItems(many, 4).test).toMatchObject({ groupSize: 11, halves: false });
  });

  it("leaves undefined statistics empty", () => {
    const one = analyzeItems(exam(["ABCD"]), 4);
    expect(one.test).toMatchObject({ groupSize: 0, kr20: null, kr21: null, reliability: null });
    expect(one.items[0]).toMatchObject({
      discrimination: null,
      pointBiserial: null,
      recommendation: null,
    });
  });
});

describe("criteria", () => {
  it("names the levels", () => {
    expect([0.29, 0.3, 0.7, 0.71].map(difficultyLevel)).toEqual([
      "hard",
      "medium",
      "medium",
      "easy",
    ]);
    expect([0.4, 0.3, 0.2, 0, -0.1].map(discriminationLevel)).toEqual([
      "excellent",
      "good",
      "fair",
      "poor",
      "negative",
    ]);
    expect([0.7, 0.5, 0.49].map(reliabilityLevel)).toEqual(["high", "fair", "low"]);
  });

  it("recommends from discrimination, difficulty and distractors", () => {
    expect(recommend(0.5, 0.35, true)).toEqual({ recommendation: "accept", reasons: [] });
    expect(recommend(0.75, 0.45, true).recommendation).toBe("accept");
    expect(recommend(0.75, 0.35, true)).toEqual({
      recommendation: "revise",
      reasons: ["tooEasy"],
    });
    expect(recommend(0.5, 0.25, false)).toEqual({
      recommendation: "revise",
      reasons: ["fairDiscrimination", "distractors"],
    });
    expect(recommend(0.1, 0.15, true)).toEqual({ recommendation: "discard", reasons: [] });
    expect(recommend(0.5, -0.2, true).recommendation).toBe("discard");
  });

  it("counts recommendations", () => {
    expect(countRecommendations(analyzeItems(SMALL, 4).items)).toEqual({
      accept: 0,
      revise: 4,
      discard: 0,
    });
  });
});
