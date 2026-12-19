import { CLASS_HEADERS, ImportError, readFirstSheet } from "@/features/import/workbook";
import { type NewStudent, parseAbsen, parsePastedStudents } from "./roster";

const NAME_HEADERS = [
  "nama",
  "name",
  "nama siswa",
  "nama peserta didik",
  "nama lengkap",
  "student",
];
const ABSEN_HEADERS = [
  "no",
  "no.",
  "nomor",
  "absen",
  "no absen",
  "no. absen",
  "nomor absen",
  "number",
];

/** Students of one class read from a workbook. `name` is "" when the file has no class column. */
export interface ImportedClass {
  name: string;
  students: NewStudent[];
}

const norm = (cell: string) => cell.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Reads class lists from the first sheet of a workbook. A header row (within the first ten rows)
 * names the columns: `Nama` (required), and optionally `No`/`Absen` and `Kelas`. One file may hold
 * several classes when it has a `Kelas` column. Without a header row every row is read like pasted
 * text: an optional number, then the name.
 */
export async function parseRosterWorkbook(
  file: File | Blob,
  fileName?: string,
): Promise<ImportedClass[]> {
  const rows = await readFirstSheet(file, fileName);
  const headerAt = rows
    .slice(0, 10)
    .findIndex((r) => r.some((c) => NAME_HEADERS.includes(norm(c))));

  const classes = new Map<string, NewStudent[]>();
  const add = (cls: string, student: NewStudent) => {
    const list = classes.get(cls) ?? [];
    list.push(student);
    classes.set(cls, list);
  };

  if (headerAt >= 0) {
    const header = (rows[headerAt] ?? []).map(norm);
    const nameCol = header.findIndex((c) => NAME_HEADERS.includes(c));
    const absenCol = header.findIndex((c) => ABSEN_HEADERS.includes(c));
    const classCol = header.findIndex((c) => CLASS_HEADERS.includes(c));
    for (const row of rows.slice(headerAt + 1)) {
      const name = (row[nameCol] ?? "").trim();
      if (!name) continue;
      add(classCol >= 0 ? (row[classCol] ?? "").trim() : "", {
        absen: absenCol >= 0 ? parseAbsen(row[absenCol]) : null,
        name,
      });
    }
  } else {
    const text = rows.map((r) => r.filter((c) => c !== "").join("\t")).join("\n");
    for (const s of parsePastedStudents(text)) add("", s);
  }

  if (classes.size === 0) throw new ImportError("noStudents");
  return [...classes.entries()]
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
    .map(([name, students]) => ({ name, students }));
}

export interface RosterTemplateLabels {
  absen: string;
  name: string;
  className: string;
  sheetName: string;
  exampleStudent: string;
  exampleClass: string;
}

/** An empty class list workbook: No, Nama, Kelas. */
export async function buildRosterTemplate(labels: RosterTemplateLabels): Promise<Uint8Array> {
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Qoreksiin";
  const sheet = workbook.addWorksheet(labels.sheetName, {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  sheet.addRow([labels.absen, labels.name, labels.className]);
  sheet.addRow([1, labels.exampleStudent, labels.exampleClass]);
  sheet.getColumn(1).width = 8;
  sheet.getColumn(2).width = 36;
  sheet.getColumn(3).width = 12;
  const header = sheet.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEA580C" } };
  return new Uint8Array(await workbook.xlsx.writeBuffer());
}
