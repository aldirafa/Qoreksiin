import { describe, expect, it } from "vitest";
import type { AnswerSheet } from "@/types/exam";
import {
  createDocument,
  documentIssues,
  formatAnswerString,
  formatRanges,
  isBlocking,
  parseAnswerString,
  questionsLostBy,
  resizeQuestions,
  setAnswerKey,
  summarize,
  toGradableExam,
} from "./document";

const sheet = (name: string, answers: string[], className = ""): AnswerSheet => ({
  id: `id-${name || answers.join("")}`,
  name,
  className,
  answers,
});

describe("answer strings", () => {
  it("reads one character per question, with blank marks", () => {
    expect(parseAnswerString("ab-C.e", 7)).toEqual(["A", "B", "", "C", "", "E", ""]);
    expect(parseAnswerString("ABCDE", 3)).toEqual(["A", "B", "C"]);
    expect(parseAnswerString("a f", 3)).toEqual(["A", "", "F"]);
  });

  it("writes answers back without trailing blanks", () => {
    expect(formatAnswerString(["A", "", "C", "", ""])).toBe("A-C");
    expect(formatAnswerString(["AB", "D"])).toBe("?D");
    expect(formatAnswerString(["", ""])).toBe("");
  });

  it("round-trips", () => {
    const answers = ["D", "", "A", "E"];
    expect(parseAnswerString(formatAnswerString(answers), 4)).toEqual(answers);
  });
});

describe("documentIssues", () => {
  it("reports a missing or invalid key as blocking", () => {
    const doc = createDocument({
      title: "T",
      answerKey: ["A", "", "F", ""],
      sheets: [sheet("Ani", [])],
    });
    const issues = documentIssues(doc);
    expect(issues).toEqual([
      { code: "keyMissing", questions: [2, 4] },
      { code: "keyInvalid", question: 3, value: "F" },
    ]);
    expect(issues.every(isBlocking)).toBe(true);
  });

  it("needs a question and a student", () => {
    expect(documentIssues(createDocument({ title: "T" })).map((i) => i.code)).toEqual([
      "noQuestions",
      "noStudents",
    ]);
  });

  it("flags rows without warning about empty ones", () => {
    const doc = createDocument({
      title: "T",
      answerKey: ["A", "B"],
      sheets: [
        sheet("Ani", ["A", "X"], "VII-A"),
        sheet("", ["B", ""]),
        sheet("", ["", ""]),
        sheet("ani ", ["A", "B"], "vii-a"),
        sheet("Ani", ["A", "B"], "VII-B"),
      ],
    });
    const issues = documentIssues(doc);
    expect(issues).toEqual([
      { code: "answerInvalid", sheetId: "id-Ani", row: 1, question: 2, value: "X" },
      { code: "noName", sheetId: "id-B", row: 2 },
      { code: "duplicateName", sheetId: "id-ani ", row: 4, name: "ani" },
    ]);
    expect(issues.some(isBlocking)).toBe(false);
  });
});

describe("toGradableExam", () => {
  it("leaves out empty sheets and names unnamed ones", () => {
    const doc = createDocument({
      title: "T",
      answerKey: ["A"],
      sheets: [sheet("", ["A"]), sheet("", [""]), sheet(" Budi ", [""], " VII-A ")],
    });
    const exam = toGradableExam(doc, (row) => `Siswa ${row}`);
    expect(exam?.answerKey).toEqual(["A"]);
    expect(exam?.sheets.map((s) => [s.name, s.className])).toEqual([
      ["Siswa 1", ""],
      ["Budi", "VII-A"],
    ]);
  });

  it("is null while the key is incomplete", () => {
    const doc = createDocument({ title: "T", answerKey: ["A", ""], sheets: [sheet("Ani", [])] });
    expect(toGradableExam(doc, String)).toBeNull();
  });
});

describe("editing", () => {
  it("resizes the key, answers and weights", () => {
    const doc = createDocument({
      title: "T",
      answerKey: ["A", "B", "C"],
      sheets: [sheet("Ani", ["A"])],
    });
    expect(doc.sheets[0]?.answers).toEqual(["A", "", ""]);

    const smaller = resizeQuestions(doc, 2);
    expect(smaller.answerKey).toEqual(["A", "B"]);
    expect(smaller.rules.questionWeights).toEqual([1, 1]);

    const bigger = resizeQuestions(doc, 4);
    expect(bigger.answerKey).toEqual(["A", "B", "C", ""]);
    expect(bigger.sheets[0]?.answers).toEqual(["A", "", "", ""]);
    expect(bigger.rules.questionWeights).toHaveLength(4);
  });

  it("lists questions with data that a smaller count would drop", () => {
    const doc = createDocument({
      title: "T",
      answerKey: ["A", "B", "", ""],
      sheets: [sheet("Ani", ["", "", "", "C"])],
    });
    expect(questionsLostBy(doc, 1)).toEqual([2, 4]);
    expect(questionsLostBy(doc, 4)).toEqual([]);
  });

  it("switches to five options when the key uses E", () => {
    const doc = createDocument({ title: "T", answerKey: ["A", ""] });
    expect(doc.rules.optionCount).toBe(4);
    expect(setAnswerKey(doc, ["A", "E"]).rules.optionCount).toBe(5);
  });

  it("summarizes for the saved list", () => {
    const doc = createDocument({
      title: "UH IPA",
      answerKey: ["A", "B"],
      sheets: [sheet("Ani", ["A", "B"], "VII-B"), sheet("Budi", [], "VII-A"), sheet("", [])],
    });
    expect(summarize(doc)).toMatchObject({
      title: "UH IPA",
      questionCount: 2,
      studentCount: 2,
      classNames: ["VII-A", "VII-B"],
    });
  });
});

describe("formatRanges", () => {
  it("joins runs of numbers", () => {
    expect(formatRanges([1, 2, 3, 5, 7, 8])).toBe("1–3, 5, 7–8");
    expect(formatRanges([])).toBe("");
  });
});
