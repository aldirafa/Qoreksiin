import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { createDocument, resizeQuestions } from "@/features/exams/document";
import { parseExam, serializeExam } from "@/features/exams/exam-file";
import { checkExam } from "@/features/grading/scoring";
import { buildStudentDocument, type StudentReportLabels } from "@/features/reports/student-report";
import { studentsPdfDefinition } from "@/features/reports/student-report-pdf";
import type { Exam, ScoringRules } from "@/types/exam";
import type { ExamObjectives } from "@/types/objectives";
import { createBank, localBankStore, parseBank, serializeBank } from "./bank";
import {
  addObjectives,
  analyzeObjectives,
  assignQuestions,
  effectiveThreshold,
  emptyObjectives,
  hasObjectives,
  levelOf,
  parsePastedObjectives,
  parseRanges,
  questionsOf,
  removeObjective,
  unassignedQuestions,
} from "./objectives";
import { bandRanges, buildObjectivesReport } from "./objectives-report";

const rules: ScoringRules = {
  optionCount: 4,
  correctPoints: 1,
  wrongPoints: 0,
  blankPoints: 0,
  guessCorrection: false,
  questionWeights: [1, 1, 1, 1, 2, 1],
  minMark: 0,
  maxMark: 100,
  decimals: 0,
  passingMark: 70,
};

function objectives(): ExamObjectives {
  let o: ExamObjectives = {
    ...emptyObjectives(6),
    list: [
      { id: "a", code: "TP1", description: "Satu" },
      { id: "b", code: "TP2", description: "Dua" },
    ],
  };
  o = assignQuestions(o, "a", [1, 2, 3]);
  o = assignQuestions(o, "b", [4, 5]);
  return o;
}

const exam: Exam = {
  answerKey: ["A", "B", "C", "D", "A", "B"],
  sheets: [
    { id: "1", name: "Ani", className: "7A", answers: ["A", "B", "C", "D", "A", "B"] },
    { id: "2", name: "Budi", className: "7A", answers: ["A", "B", "D", "D", "B", ""] },
    { id: "3", name: "Citra", className: "7B", answers: ["A", "C", "D", "A", "A", "B"] },
  ],
};

describe("question ranges", () => {
  it("reads ranges in the usual ways", () => {
    expect(parseRanges("1-3, 7", 10)).toEqual([1, 2, 3, 7]);
    expect(parseRanges("5–3; 9", 10)).toEqual([3, 4, 5, 9]);
    expect(parseRanges("1 s.d. 3", 10)).toEqual([1, 2, 3]);
    expect(parseRanges("2 sd 4", 10)).toEqual([2, 3, 4]);
    expect(parseRanges("", 10)).toEqual([]);
    expect(parseRanges("1-11", 10)).toBeNull();
    expect(parseRanges("a", 10)).toBeNull();
  });

  it("moves questions between objectives", () => {
    let o = objectives();
    expect(questionsOf(o, "a")).toEqual([1, 2, 3]);
    o = assignQuestions(o, "b", [3, 4]);
    expect(questionsOf(o, "a")).toEqual([1, 2]);
    expect(questionsOf(o, "b")).toEqual([3, 4]);
    expect(unassignedQuestions(o)).toEqual([5, 6]);
    o = removeObjective(o, "a");
    expect(o.list.map((x) => x.code)).toEqual(["TP2"]);
    expect(unassignedQuestions(o)).toEqual([1, 2, 5, 6]);
  });

  it("follows the number of questions", () => {
    const doc = { ...createDocument({ title: "", questionCount: 6 }), objectives: objectives() };
    expect(resizeQuestions(doc, 4).objectives?.byQuestion).toEqual(["a", "a", "a", "b"]);
    expect(resizeQuestions(doc, 8).objectives?.byQuestion).toHaveLength(8);
  });
});

describe("objective lists", () => {
  it("reads pasted objectives", () => {
    expect(
      parsePastedObjectives(
        "TP 7.1 Menjelaskan ciri\n7.2. Mengklasifikasikan\nKD3\tMenganalisis data\nTanpa kode",
      ),
    ).toEqual([
      { code: "TP 7.1", description: "Menjelaskan ciri" },
      { code: "7.2", description: "Mengklasifikasikan" },
      { code: "KD3", description: "Menganalisis data" },
      { code: "TP 4", description: "Tanpa kode" },
    ]);
  });

  it("adds objectives from a bank once, by code", () => {
    const o = addObjectives(objectives(), [
      { code: "tp1", description: "lain" },
      { code: "TP3", description: "Tiga" },
    ]);
    expect(o.list.map((x) => x.code)).toEqual(["TP1", "TP2", "TP3"]);
    expect(questionsOf(o, "a")).toEqual([1, 2, 3]);
  });

  it("is only analyzed once a question is linked", () => {
    expect(hasObjectives(undefined)).toBe(false);
    expect(hasObjectives({ ...objectives(), byQuestion: Array(6).fill("") })).toBe(false);
    expect(hasObjectives(objectives())).toBe(true);
  });

  it("is kept in exam files", () => {
    const doc = {
      ...createDocument({ title: "", answerKey: exam.answerKey }),
      objectives: { ...objectives(), threshold: 80 },
    };
    expect(parseExam(serializeExam(doc)).objectives).toEqual(doc.objectives);
    const { objectives: _o, ...without } = doc;
    expect(parseExam(serializeExam(without)).objectives).toBeUndefined();
  });
});

describe("achievement", () => {
  it("takes the threshold from the KKM on the mark scale", () => {
    expect(effectiveThreshold(objectives(), rules)).toBe(70);
    expect(effectiveThreshold(objectives(), { ...rules, minMark: 10, maxMark: 110 })).toBe(60);
    expect(effectiveThreshold(objectives(), { ...rules, passingMark: null })).toBe(75);
    expect(effectiveThreshold({ ...objectives(), threshold: 50 }, rules)).toBe(50);
  });

  it("gives levels by the bands", () => {
    const bands = [40, 65, 85] as [number, number, number];
    expect([0, 40, 40.5, 65, 66, 85, 86, 100].map((p) => levelOf(p, bands))).toEqual([
      "needsGuidance",
      "needsGuidance",
      "fair",
      "fair",
      "good",
      "good",
      "veryGood",
      "veryGood",
    ]);
    expect(bandRanges(bands).fair).toBe("41–65");
  });

  it("weighs questions and finds who needs remedial", () => {
    const results = checkExam(exam, rules);
    const a = analyzeObjectives(results, objectives(), rules);
    expect(a.threshold).toBe(70);
    // TP2 = questions 4 (weight 1) and 5 (weight 2).
    expect(a.students.map((s) => s.objectives.map((o) => o.percent))).toEqual([
      [100, 100],
      [66.7, 33.3],
      [33.3, 66.7],
    ]);
    expect(a.students.map((s) => s.remedial)).toEqual([[], ["TP1", "TP2"], ["TP1", "TP2"]]);
    expect(a.rows.map((r) => [r.average, r.level, r.achieved, r.notAchieved])).toEqual([
      [66.7, "good", 1, 2],
      [66.7, "good", 1, 2],
    ]);
    expect(a.rows[0]?.notAchievedNames).toEqual(["Budi", "Citra"]);
    expect(a.unassigned).toEqual([6]);
  });

  it("makes a report for Excel, Word and PDF", () => {
    const a = analyzeObjectives(checkExam(exam, rules), objectives(), rules);
    const report = buildObjectivesReport(
      a,
      { title: "UH", subject: "IPA", date: "", className: null },
      (key) => key,
      (v) => String(v),
    );
    const [recap, students, notes] = report.sections;
    expect(recap?.kind === "table" && recap.rows).toHaveLength(2);
    expect(students?.kind === "table" && students.headers).toEqual([
      "export.columns.number",
      "export.columns.name",
      "export.columns.class",
      "TP1",
      "TP2",
      "objectives.columns.remedial",
    ]);
    expect(notes?.kind === "paragraphs" && notes.lines[0]).toBe("TP1: Budi, Citra");
  });

  it("adds objectives to the student report", async () => {
    const [result] = checkExam(exam, rules);
    if (!result) throw new Error("no result");
    const labels: StudentReportLabels = {
      subtitle: "Laporan",
      className: "Kelas",
      summary: "Ringkasan",
      correct: "Benar",
      wrong: "Salah",
      blank: "Kosong",
      score: "Skor",
      mark: "Nilai",
      rulesNote: "Aturan",
      passing: null,
      points: "Poin",
      format: String,
      breakdown: "Rincian",
      question: "Soal",
      answer: "Jawaban",
      key: "Kunci",
      result: "Hasil",
      status: { correct: "Benar", wrong: "Salah", blank: "Kosong" },
      footer: "Qoreksiin",
      objectives: {
        title: "Ketercapaian TP",
        headers: ["Kode", "TP", "%", "Ket"],
        rows: () => [{ cells: ["TP1", "Satu", "100%", "Tercapai"], achieved: true }],
      },
    };
    const { Packer } = await import("docx");
    const zip = await JSZip.loadAsync(
      await (await Packer.toBlob(buildStudentDocument(result, labels))).arrayBuffer(),
    );
    const xml = (await zip.file("word/document.xml")?.async("string")) ?? "";
    expect(xml).toContain("Ketercapaian TP");
    expect(xml).toContain("Tercapai");
    expect(JSON.stringify(studentsPdfDefinition([result], labels, "x").content)).toContain(
      "Ketercapaian TP",
    );
  });
});

describe("TP banks", () => {
  it("round-trip and are listed by subject", async () => {
    const data = new Map<string, string>();
    const storage = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    } as unknown as Storage;
    const store = localBankStore(storage);
    const ipa = {
      ...createBank("IPA", "Kelas 7"),
      objectives: [{ id: "x", code: "TP1", description: "Satu" }],
    };
    const bin = createBank("Bahasa Indonesia");
    expect(parseBank(serializeBank(ipa))).toEqual(ipa);
    expect(parseBank("{}")).toBeNull();
    await store.save(ipa);
    await store.save(bin);
    expect((await store.all()).map((b) => b.subject)).toEqual(["Bahasa Indonesia", "IPA"]);
    await store.remove(bin.id);
    expect(await store.get(ipa.id)).toEqual(ipa);
    expect((await store.all()).map((b) => b.subject)).toEqual(["IPA"]);
  });
});
