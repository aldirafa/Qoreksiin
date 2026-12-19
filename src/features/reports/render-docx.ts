import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import {
  type Cell,
  cellParts,
  cellText,
  HEADER_FILL,
  type ReportTable,
  type TableReport,
  TONE_COLORS,
} from "./table-report";

const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: "auto" };
const SMALL = 18; // half-points: 9 pt

function tableCell(
  text: string,
  opts: { bold?: boolean; color?: string; fill?: string; left?: boolean; width?: number },
) {
  return new TableCell({
    width: opts.width ? { size: opts.width, type: WidthType.PERCENTAGE } : undefined,
    shading: opts.fill ? { type: ShadingType.CLEAR, color: "auto", fill: opts.fill } : undefined,
    children: [
      new Paragraph({
        alignment: opts.left ? AlignmentType.LEFT : AlignmentType.CENTER,
        children: [new TextRun({ text, bold: opts.bold, color: opts.color, size: SMALL })],
      }),
    ],
  });
}

function percentWidths(table: ReportTable): number[] {
  const raw = table.headers.map((_, c) => table.widths?.[c] ?? 1);
  const total = raw.reduce((a, b) => a + b, 0);
  return raw.map((w) => (w / total) * 100);
}

function buildTable(report: TableReport, table: ReportTable): Table {
  const widths = percentWidths(table);
  const body = (cell: Cell, c: number) => {
    const { tone, bold } = cellParts(cell);
    return tableCell(cellText(report, cell, table.decimals?.[c]), {
      bold,
      color: tone ? TONE_COLORS[tone].text : undefined,
      fill: tone ? TONE_COLORS[tone].fill : undefined,
      left: table.leftAligned?.includes(c),
      width: widths[c],
    });
  };
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: table.headers.map((h, c) =>
          tableCell(h, { bold: true, color: "FFFFFF", fill: HEADER_FILL, width: widths[c] }),
        ),
      }),
      ...table.rows.map((row) => new TableRow({ children: row.map(body) })),
    ],
  });
}

/** Builds the report as a Word document. */
export function reportToDocument(report: TableReport): Document {
  const children: (Paragraph | Table)[] = [
    new Paragraph({ text: report.title, heading: HeadingLevel.HEADING_1 }),
  ];
  if (report.subtitle) {
    children.push(
      new Paragraph({
        spacing: { after: 200 },
        children: [new TextRun({ text: report.subtitle, color: "6B7280", italics: true })],
      }),
    );
  }
  if (report.facts.length > 0) {
    children.push(
      new Table({
        width: { size: 60, type: WidthType.PERCENTAGE },
        borders: {
          top: NO_BORDER,
          bottom: NO_BORDER,
          left: NO_BORDER,
          right: NO_BORDER,
          insideHorizontal: NO_BORDER,
          insideVertical: NO_BORDER,
        },
        rows: report.facts.map(
          ([label, value]) =>
            new TableRow({
              children: [
                new TableCell({ children: [new Paragraph(label)] }),
                new TableCell({
                  children: [
                    new Paragraph({ children: [new TextRun({ text: value, bold: true })] }),
                  ],
                }),
              ],
            }),
        ),
      }),
    );
  }

  for (const section of report.sections) {
    children.push(
      new Paragraph({
        text: section.title,
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 360, after: 160 },
      }),
    );
    if (section.kind === "table") children.push(buildTable(report, section));
    else {
      for (const line of section.lines) {
        children.push(new Paragraph({ spacing: { after: 80 }, children: [new TextRun(line)] }));
      }
    }
  }

  children.push(
    new Paragraph({
      spacing: { before: 400 },
      children: [new TextRun({ text: report.footer, color: "6B7280", size: 16, italics: true })],
    }),
  );

  return new Document({
    creator: "Qoreksiin",
    title: report.title,
    sections: [
      {
        properties: report.landscape
          ? { page: { size: { orientation: PageOrientation.LANDSCAPE } } }
          : undefined,
        children,
      },
    ],
  });
}

export async function reportToDocx(report: TableReport): Promise<Blob> {
  return Packer.toBlob(reportToDocument(report));
}
