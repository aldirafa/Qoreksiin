import ExcelJS from "exceljs";
import JSZip from "jszip";
import { beforeAll, describe, expect, it } from "vitest";
import type { Translate } from "@/features/analysis/analysis-report";
import { defaultRules } from "@/features/grading/rules";
import { checkExam, sortResults } from "@/features/grading/scoring";
import { reportToXlsx } from "@/features/reports/render-xlsx";
import { buildStudentsDocument, type StudentReportLabels } from "@/features/reports/student-report";
import { studentsPdfDefinition } from "@/features/reports/student-report-pdf";
import i18n, { setLanguage } from "@/i18n";
import type { Exam, ScoringRules, StudentResult } from "@/types/exam";
import { buildRecapReport, loadRecapOptions, rankResults, saveRecapOptions } from "./recap";

/** Cell values of a worksheet row, from column A. */
function rowValues(ws: ExcelJS.Worksheet | undefined, row: number): unknown[] {
  if (!ws) throw new Error("sheet missing");
  return (ws.getRow(row).values as unknown[]).slice(1);
}

const t: Translate = (key, options) => String(i18n.t(key, options as never));
const format = (v: number, d = 2) =>
  new Intl.NumberFormat("id", { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);

const exam: Exam = {
  answerKey: ["A", "B", "C", "D"],
  sheets: [
    { id: "1", name: "Ani", className: "VII-A", answers: ["A", "B", "C", "D"] },
    { id: "2", name: "Budi", className: "VII-A", answers: ["A", "B", "", "A"] },
    { id: "3", name: "Citra", className: "VII-B", answers: ["A", "B", "C", "A"] },
    { id: "4", name: "Dodi", className: "VII-B", answers: ["A", "C", "C", "A"] },
    { id: "5", name: "Eka", className: "VII-B", answers: ["A", "B", "C", "D"] },
  ],
};

const rules: ScoringRules = { ...defaultRules(exam), passingMark: 75 };
const results = sortResults(checkExam(exam, rules));
const meta = {
  title: "UH IPA",
  subject: "IPA",
  date: "1 Des 2026",
  className: null,
  rulesNote: "Standar",
};

const result = (id: string, className: string, mark: number) =>
  ({ id, className, mark }) as StudentResult;

describe("rankResults", () => {
  const list = [
    result("a", "X", 90),
    result("b", "X", 80),
    result("c", "X", 90),
    result("d", "Y", 70),
    result("e", "X", 70),
  ];

  it("shares ranks on equal marks and skips the next", () => {
    expect(Object.fromEntries(rankResults(list, "all"))).toEqual({ a: 1, c: 1, b: 3, d: 4, e: 4 });
  });

  it("ranks each class on its own", () => {
    expect(Object.fromEntries(rankResults(list, "class"))).toEqual({
      a: 1,
      c: 1,
      b: 3,
      e: 4,
      d: 1,
    });
  });

  it("ranks nobody when turned off", () => {
    expect(rankResults(list, "none").size).toBe(0);
  });
});

describe("buildRecapReport", () => {
  beforeAll(() => setLanguage("id"));

  it("puts each class and its answers on their own Excel sheets", async () => {
    const report = buildRecapReport(
      results,
      rules,
      meta,
      { rank: "class", layout: "perClass" },
      true,
      t,
      format,
    );
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await reportToXlsx(report)).buffer as ArrayBuffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual([
      "Rekap Nilai",
      "VII-A",
      "VII-B",
      "Jawaban VII-A",
      "Jawaban VII-B",
    ]);

    const b = wb.getWorksheet("VII-B");
    const header = rowValues(b, 2);
    expect(header).toEqual([
      "No.",
      "Nama",
      "Benar",
      "Salah",
      "Kosong",
      "Skor",
      "Nilai",
      "Status",
      "Peringkat kelas",
    ]);
    // Citra 75, Dodi 50, Eka 100: sorted by name, ranked by mark.
    expect(rowValues(b, 3)).toEqual([1, "Citra", 3, 1, 0, 3, 75, "Tuntas", 2]);
    expect(b?.getRow(4).getCell(9).value).toBe(3);

    const answers = wb.getWorksheet("Jawaban VII-A");
    expect(rowValues(answers, 3)).toEqual(["", "Kunci", "A", "B", "C", "D"]);
    expect(rowValues(answers, 5)).toEqual([2, "Budi", "A", "B", "–", "A"]);
  });

  it("puts every class on one Excel sheet with a class column", () => {
    const report = buildRecapReport(
      results,
      rules,
      meta,
      { rank: "all", layout: "single" },
      true,
      t,
      format,
    );
    const sheets = report.sections.flatMap((s) => (s.kind === "table" ? [s.sheet] : []));
    expect(sheets).toEqual(["Rekap", "Jawaban"]);
    const recap = report.sections[0];
    if (recap?.kind !== "table") throw new Error("recap missing");
    expect(recap.headers).toContain("Kelas");
    expect(recap.headers.at(-1)).toBe("Peringkat seangkatan");
    expect(recap.rows).toHaveLength(5);
  });

  it("gives Word and PDF a table per class, without answers or a rank when off", () => {
    const noKkm = { ...rules, passingMark: null };
    const report = buildRecapReport(
      results,
      noKkm,
      meta,
      { rank: "none", layout: "single" },
      false,
      t,
      format,
    );
    expect(report.sections.map((s) => s.title)).toEqual(["Kelas VII-A", "Kelas VII-B"]);
    const first = report.sections[0];
    if (first?.kind !== "table") throw new Error("table missing");
    expect(first.headers).toEqual(["No.", "Nama", "Benar", "Salah", "Kosong", "Skor", "Nilai"]);
    expect(report.facts).toContainEqual(["Rata-rata", "75,0"]);
    expect(report.facts.map(([label]) => label)).not.toContain("Tuntas");
  });

  it("counts passing students in the facts", () => {
    const report = buildRecapReport(
      results,
      rules,
      meta,
      { rank: "none", layout: "single" },
      false,
      t,
      format,
    );
    expect(report.facts).toContainEqual(["Tuntas", "3 dari 5 siswa"]);
  });
});

describe("recap options", () => {
  it("remembers the choices", () => {
    expect(loadRecapOptions()).toEqual({ rank: "none", layout: "perClass" });
    saveRecapOptions({ rank: "all", layout: "single" });
    expect(loadRecapOptions()).toEqual({ rank: "all", layout: "single" });
  });
});

describe("student reports in one file", () => {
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
  };

  it("starts each student on a new page in Word", async () => {
    const { Packer } = await import("docx");
    const zip = await JSZip.loadAsync(
      await (await Packer.toBlob(buildStudentsDocument(results, labels, "Semua"))).arrayBuffer(),
    );
    const xml = (await zip.file("word/document.xml")?.async("string")) ?? "";
    for (const r of results) expect(xml).toContain(r.name);
    // One section per student; Word starts every section on a new page.
    expect(xml.match(/<w:sectPr/g)).toHaveLength(results.length);
  });

  it("breaks the page before every student but the first in PDF", () => {
    const content = studentsPdfDefinition(results, labels, "Semua").content as {
      pageBreak?: string;
    }[];
    expect(content.filter((c) => c.pageBreak === "before")).toHaveLength(results.length - 1);
  });
});
