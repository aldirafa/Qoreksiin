import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { ImportError } from "@/features/import/workbook";
import { buildRosterTemplate, parseRosterWorkbook } from "./roster-workbook";

async function xlsx(rows: (string | number | null)[][]): Promise<Blob> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("S");
  for (const r of rows) ws.addRow(r);
  return new Blob([await wb.xlsx.writeBuffer()]);
}

describe("parseRosterWorkbook", () => {
  it("reads several classes from a header row below a title", async () => {
    const classes = await parseRosterWorkbook(
      await xlsx([
        ["DAFTAR SISWA 2026/2027"],
        [],
        ["No", "Nama Siswa", "Kelas"],
        [1, "Ani", "VII-B"],
        [2, "Budi", "VII-A"],
        [null, "", "VII-A"],
        ["x", "Citra", "VII-A"],
      ]),
      "kelas.xlsx",
    );
    expect(classes).toEqual([
      {
        name: "VII-A",
        students: [
          { absen: 2, name: "Budi" },
          { absen: null, name: "Citra" },
        ],
      },
      { name: "VII-B", students: [{ absen: 1, name: "Ani" }] },
    ]);
  });

  it("reads rows without a header like pasted text", async () => {
    const classes = await parseRosterWorkbook(
      await xlsx([
        [1, "Ani"],
        [2, "Budi"],
      ]),
      "kelas.xlsx",
    );
    expect(classes).toEqual([
      {
        name: "",
        students: [
          { absen: 1, name: "Ani" },
          { absen: 2, name: "Budi" },
        ],
      },
    ]);
  });

  it("rejects a file without students", async () => {
    await expect(parseRosterWorkbook(await xlsx([["Nama"]]), "k.xlsx")).rejects.toBeInstanceOf(
      ImportError,
    );
  });

  it("reads its own template", async () => {
    const bytes = await buildRosterTemplate({
      absen: "No",
      name: "Nama",
      className: "Kelas",
      sheetName: "Daftar kelas",
      exampleStudent: "Contoh Siswa",
      exampleClass: "VII-A",
    });
    const classes = await parseRosterWorkbook(
      new Blob([bytes as Uint8Array<ArrayBuffer>]),
      "t.xlsx",
    );
    expect(classes).toEqual([{ name: "VII-A", students: [{ absen: 1, name: "Contoh Siswa" }] }]);
  });
});
