import type { Worksheet } from "exceljs";
import {
  cellParts,
  HEADER_FILL,
  type ReportTable,
  type TableReport,
  TONE_COLORS,
} from "./table-report";

const argb = (hex: string) => `FF${hex}`;

/** Excel sheet names: at most 31 characters, none of : \ / ? * [ ]. */
function sheetName(name: string): string {
  return name.replace(/[:\\/?*[\]]/g, " ").slice(0, 31) || "Sheet";
}

function writeTable(ws: Worksheet, table: ReportTable, startRow: number): number {
  let r = startRow;
  ws.getCell(r, 1).value = table.title;
  ws.getCell(r, 1).font = { bold: true, size: 12 };
  r++;

  const header = ws.getRow(r);
  table.headers.forEach((h, c) => {
    const cell = header.getCell(c + 1);
    cell.value = h;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: argb(HEADER_FILL) } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  });
  r++;

  for (const row of table.rows) {
    const xRow = ws.getRow(r);
    row.forEach((raw, c) => {
      const { value, tone, bold } = cellParts(raw);
      const cell = xRow.getCell(c + 1);
      cell.value = value ?? "";
      const decimals = table.decimals?.[c];
      if (typeof value === "number" && decimals !== undefined) {
        cell.numFmt = decimals === 0 ? "0" : `0.${"0".repeat(decimals)}`;
      }
      cell.alignment = {
        horizontal: table.leftAligned?.includes(c) ? "left" : "center",
        vertical: "top",
        wrapText: true,
      };
      if (tone) {
        cell.font = { bold, color: { argb: argb(TONE_COLORS[tone].text) } };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: argb(TONE_COLORS[tone].fill) },
        };
      } else if (bold) {
        cell.font = { bold: true };
      }
    });
    r++;
  }
  return r;
}

function setWidths(ws: Worksheet, table: ReportTable) {
  table.headers.forEach((h, c) => {
    const relative = table.widths?.[c];
    const width = relative ? relative * 6 : Math.max(8, h.length + 2);
    const column = ws.getColumn(c + 1);
    column.width = Math.max(column.width ?? 0, Math.min(60, width));
  });
}

/** Saves the report as a workbook. Tables with a `sheet` get their own worksheet. */
export async function reportToXlsx(report: TableReport): Promise<Uint8Array> {
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Qoreksiin";

  const first = workbook.addWorksheet(sheetName(report.title));
  first.getCell(1, 1).value = report.title;
  first.getCell(1, 1).font = { bold: true, size: 14 };
  let r = 2;
  if (report.subtitle) {
    first.getCell(r, 1).value = report.subtitle;
    first.getCell(r, 1).font = { italic: true, color: { argb: argb("6B7280") } };
    r++;
  }
  r++;
  for (const [label, value] of report.facts) {
    first.getCell(r, 1).value = label;
    first.getCell(r, 2).value = value;
    first.getCell(r, 2).font = { bold: true };
    r++;
  }
  first.getColumn(1).width = 28;
  first.getColumn(2).width = 24;

  const used = new Set([first.name.toLowerCase()]);
  const uniqueName = (name: string) => {
    let candidate = sheetName(name);
    for (let n = 2; used.has(candidate.toLowerCase()); n++) {
      const suffix = ` (${n})`;
      candidate = sheetName(name).slice(0, 31 - suffix.length) + suffix;
    }
    used.add(candidate.toLowerCase());
    return candidate;
  };

  for (const section of report.sections) {
    if (section.kind === "table" && section.sheet) {
      const ws = workbook.addWorksheet(uniqueName(section.sheet), {
        views: [{ state: "frozen", ySplit: 2 }],
      });
      writeTable(ws, section, 1);
      setWidths(ws, section);
      continue;
    }
    r++;
    if (section.kind === "table") {
      r = writeTable(first, section, r);
      setWidths(first, section);
    } else {
      first.getCell(r, 1).value = section.title;
      first.getCell(r, 1).font = { bold: true, size: 12 };
      r++;
      for (const line of section.lines) {
        first.getCell(r, 1).value = line;
        r++;
      }
    }
  }

  r++;
  first.getCell(r, 1).value = report.footer;
  first.getCell(r, 1).font = { italic: true, color: { argb: argb("6B7280") } };

  return new Uint8Array(await workbook.xlsx.writeBuffer());
}
