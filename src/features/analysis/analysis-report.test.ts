import ExcelJS from "exceljs";
import JSZip from "jszip";
import { beforeAll, describe, expect, it } from "vitest";
import { reportToDocx } from "@/features/reports/render-docx";
import { columnWidths, reportToPdfDefinition } from "@/features/reports/render-pdf";
import { reportToXlsx } from "@/features/reports/render-xlsx";
import i18n, { setLanguage } from "@/i18n";
import type { Exam } from "@/types/exam";
import { buildAnalysisReport, type Translate } from "./analysis-report";
import { analyzeItems } from "./item-analysis";

const t: Translate = (key, options) => String(i18n.t(key, options as never));
const format = (v: number, d = 2) =>
  new Intl.NumberFormat("id", { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);

const exam: Exam = {
  answerKey: ["A", "B", "C", "D"],
  sheets: ["ABCD", "ABCA", "ABAA", "ACAB", "BCAB", "ABCD"].map((a, i) => ({
    id: String(i),
    name: `S${i}`,
    className: "VII-A",
    answers: [...a],
  })),
};

const meta = { title: "UH IPA", subject: "IPA", date: "1 Des 2026", className: null };

describe("buildAnalysisReport", () => {
  beforeAll(() => setLanguage("id"));

  it("lists facts, recommendations, items and distractors", () => {
    const report = buildAnalysisReport(analyzeItems(exam, 4), meta, t, format);
    expect(report.title).toBe("Analisis Butir Soal");
    expect(report.facts).toContainEqual(["Kelas", "Semua kelas"]);
    expect(report.facts).toContainEqual(["Reliabilitas KR-20", "0,83 (tinggi)"]);
    expect(report.facts).toContainEqual(["Kelompok atas/bawah", "3 siswa (50%, kelas kecil)"]);

    const titles = report.sections.map((s) => s.title);
    expect(titles).toEqual([
      "Catatan",
      "Ringkasan rekomendasi",
      "Analisis per butir soal",
      "Sebaran jawaban dan efektivitas pengecoh",
      "Kriteria yang dipakai",
    ]);

    const items = report.sections[2];
    if (items?.kind !== "table") throw new Error("items table missing");
    expect(items.rows).toHaveLength(4);
    expect(items.rows[0]?.at(-1)).toBe("terlalu mudah; pengecoh C, D perlu diganti");

    const options = report.sections[3];
    if (options?.kind !== "table") throw new Error("options table missing");
    expect(options.rows).toHaveLength(16);
  });

  it("saves as Excel with a sheet per large table", async () => {
    const report = buildAnalysisReport(analyzeItems(exam, 4), meta, t, format);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await reportToXlsx(report)).buffer as ArrayBuffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual([
      "Analisis Butir Soal",
      "Butir soal",
      "Pengecoh",
    ]);
    const items = wb.getWorksheet("Butir soal");
    expect(items?.getCell(3, 1).value).toBe(1);
    expect(items?.getCell(3, 5).value).toBe(0.8333);
  });

  it("saves as Word", async () => {
    const report = buildAnalysisReport(analyzeItems(exam, 4), meta, t, format);
    const zip = await JSZip.loadAsync(await (await reportToDocx(report)).arrayBuffer());
    const xml = await zip.file("word/document.xml")?.async("string");
    expect(xml).toContain("Analisis per butir soal");
    expect(xml).toContain("Diterima");
  });

  it("describes a landscape PDF", () => {
    const report = buildAnalysisReport(analyzeItems(exam, 4), meta, t, format);
    const pdf = reportToPdfDefinition(report);
    expect(pdf.pageOrientation).toBe("landscape");
    expect(JSON.stringify(pdf.content)).toContain("Kriteria yang dipakai");
  });
});

describe("PDF column widths", () => {
  it("fills the page in points, keeping the relative widths", () => {
    const widths = columnWidths(
      { kind: "table", title: "", headers: ["a", "b", "c"], rows: [], widths: [1, 2, 1] },
      false,
    );
    expect(widths.every(Number.isInteger)).toBe(true);
    expect(widths[1]).toBeCloseTo((widths[0] ?? 0) * 2, -1);
    expect(widths.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(595 - 72);
  });
});
