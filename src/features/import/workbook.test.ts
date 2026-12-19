import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import type { AnswerSheet } from "@/types/exam";
import { buildTemplate, ImportError, parseWorkbook } from "./workbook";

/** Sheets without their generated ids. */
const withoutIds = (sheets: AnswerSheet[]) => sheets.map(({ id: _id, ...rest }) => rest);

const labels = {
  name: "Nama",
  className: "Kelas",
  key: "KUNCI",
  sheetName: "Jawaban",
  exampleStudent: "Contoh Siswa",
  exampleClass: "VII-A",
};

async function xlsx(rows: (string | number | null)[][]): Promise<Blob> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("S");
  for (const r of rows) ws.addRow(r);
  return new Blob([await wb.xlsx.writeBuffer()]);
}

async function importError(blob: Blob): Promise<ImportError> {
  try {
    await parseWorkbook(blob, "x.xlsx");
  } catch (e) {
    if (e instanceof ImportError) return e;
    throw e;
  }
  throw new Error("expected an ImportError");
}

describe("parseWorkbook", () => {
  it("reads the format without a class column", async () => {
    const exam = await parseWorkbook(
      await xlsx([
        ["Name", 1, 2, 3],
        [null, "a", "B", "c "],
        ["Ani", "A", "b", null],
        [null, null, null, null],
        ["Budi", "C", "-", "C"],
      ]),
      "x.xlsx",
    );
    expect(exam.answerKey).toEqual(["A", "B", "C"]);
    expect(withoutIds(exam.sheets)).toEqual([
      { name: "Ani", className: "", answers: ["A", "B", ""] },
      { name: "Budi", className: "", answers: ["C", "", "C"] },
    ]);
    expect(new Set(exam.sheets.map((s) => s.id)).size).toBe(2);
  });

  it("reads the class column", async () => {
    const exam = await parseWorkbook(
      await xlsx([
        ["Nama", "Kelas", 1, 2],
        ["KUNCI", null, "D", "E"],
        ["Ani", "VII-A", "D", "A"],
      ]),
      "x.xlsx",
    );
    expect(exam.answerKey).toEqual(["D", "E"]);
    expect(withoutIds(exam.sheets)[0]).toEqual({
      name: "Ani",
      className: "VII-A",
      answers: ["D", "A"],
    });
  });

  it("keeps a missing or invalid key and rows without a name, for fixing in the app", async () => {
    const exam = await parseWorkbook(
      await xlsx([
        ["Nama", 1, 2],
        [null, "F", null],
        ["Ani", "A", "X"],
        [null, "B", "C"],
        [null, null, null],
      ]),
      "x.xlsx",
    );
    expect(exam.answerKey).toEqual(["F", ""]);
    expect(withoutIds(exam.sheets)).toEqual([
      { name: "Ani", className: "", answers: ["A", "X"] },
      { name: "", className: "", answers: ["B", "C"] },
    ]);
  });

  it("rejects a workbook without question columns", async () => {
    const e = await importError(
      await xlsx([
        ["Nama", null],
        [null, "A"],
        ["Ani", "B"],
      ]),
    );
    expect(e.code).toBe("noQuestions");
  });

  it("rejects other file types", async () => {
    await expect(parseWorkbook(new Blob(["x"]), "jawaban.csv")).rejects.toMatchObject({
      code: "notXlsx",
    });
  });

  it("round-trips the template once filled in", async () => {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await buildTemplate(3, labels)).buffer as ArrayBuffer);
    const ws = wb.worksheets[0];
    if (!ws) throw new Error("template has no sheet");
    ws.getRow(2).getCell(3).value = "A";
    ws.getRow(2).getCell(4).value = "B";
    ws.getRow(2).getCell(5).value = "C";
    ws.getRow(3).getCell(3).value = "A";

    const exam = await parseWorkbook(new Blob([await wb.xlsx.writeBuffer()]), "t.xlsx");
    expect(exam.answerKey).toEqual(["A", "B", "C"]);
    expect(withoutIds(exam.sheets)).toEqual([
      { name: "Contoh Siswa", className: "VII-A", answers: ["A", "", ""] },
    ]);
  });
});
