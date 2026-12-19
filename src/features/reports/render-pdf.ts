import type { Content, TDocumentDefinitions } from "pdfmake/interfaces";
import {
  type Cell,
  cellParts,
  cellText,
  HEADER_FILL,
  type ReportTable,
  type TableReport,
  TONE_COLORS,
} from "./table-report";

const hex = (color: string) => `#${color}`;

const MARGIN = 36;
/** A4 in points. */
const PAGE = { width: 595.28, height: 841.89 };
/** Horizontal padding plus border of a table cell, in points. */
const CELL_EXTRA = 9;

/**
 * Column widths in points. pdfmake only splits space equally between `*` columns, so relative
 * widths are turned into fixed ones that fill the page.
 */
export function columnWidths(table: ReportTable, landscape: boolean): number[] {
  const page = landscape ? PAGE.height : PAGE.width;
  const free = page - 2 * MARGIN - table.headers.length * CELL_EXTRA;
  const raw = table.headers.map((_, c) => table.widths?.[c] ?? 1);
  const total = raw.reduce((a, b) => a + b, 0);
  return raw.map((w) => Math.floor((free * w) / total));
}

function tableContent(report: TableReport, table: ReportTable): Content {
  const body = (cell: Cell, c: number) => {
    const { tone, bold } = cellParts(cell);
    return {
      text: cellText(report, cell, table.decimals?.[c]),
      bold,
      color: tone ? hex(TONE_COLORS[tone].text) : undefined,
      fillColor: tone ? hex(TONE_COLORS[tone].fill) : undefined,
      alignment: table.leftAligned?.includes(c) ? ("left" as const) : ("center" as const),
    };
  };
  return {
    table: {
      headerRows: 1,
      widths: columnWidths(table, report.landscape ?? false),
      body: [
        table.headers.map((h) => ({
          text: h,
          bold: true,
          color: "#FFFFFF",
          fillColor: hex(HEADER_FILL),
          alignment: "center" as const,
        })),
        ...table.rows.map((row) => row.map(body)),
      ],
    },
    layout: {
      hLineColor: () => "#D4D4D8",
      vLineColor: () => "#D4D4D8",
      hLineWidth: () => 0.5,
      vLineWidth: () => 0.5,
    },
    fontSize: 8,
  };
}

/** Describes the report for pdfmake. */
export function reportToPdfDefinition(report: TableReport): TDocumentDefinitions {
  const content: Content[] = [{ text: report.title, style: "title" }];
  if (report.subtitle) content.push({ text: report.subtitle, style: "subtitle" });
  if (report.facts.length > 0) {
    content.push({
      table: {
        widths: ["auto", "*"],
        body: report.facts.map(([label, value]) => [label, { text: value, bold: true }]),
      },
      layout: "noBorders",
      margin: [0, 0, 0, 8],
    });
  }
  for (const section of report.sections) {
    content.push({ text: section.title, style: "heading" });
    if (section.kind === "table") content.push(tableContent(report, section));
    else content.push({ ul: section.lines, margin: [0, 0, 0, 4] });
  }
  content.push({ text: report.footer, style: "footer" });

  return {
    info: { title: report.title, creator: "Qoreksiin", producer: "Qoreksiin" },
    pageSize: "A4",
    pageOrientation: report.landscape ? "landscape" : "portrait",
    pageMargins: [MARGIN, MARGIN, MARGIN, MARGIN],
    defaultStyle: { font: "Roboto", fontSize: 10 },
    styles: {
      title: { fontSize: 18, bold: true, margin: [0, 0, 0, 2] },
      subtitle: { color: "#6B7280", italics: true, margin: [0, 0, 0, 10] },
      heading: { fontSize: 12, bold: true, margin: [0, 12, 0, 6] },
      footer: { color: "#6B7280", fontSize: 8, italics: true, margin: [0, 16, 0, 0] },
    },
    content,
  };
}

/** Renders a pdfmake document. pdfmake and its fonts are loaded only when needed. */
export async function createPdf(definition: TDocumentDefinitions): Promise<Blob> {
  const [{ default: pdfMake }, { default: vfs }] = await Promise.all([
    import("pdfmake/build/pdfmake"),
    import("pdfmake/build/vfs_fonts"),
  ]);
  pdfMake.addVirtualFileSystem(vfs);
  return pdfMake.createPdf(definition).getBlob();
}

/** Builds the report as a PDF. */
export async function reportToPdf(report: TableReport): Promise<Blob> {
  return createPdf(reportToPdfDefinition(report));
}
