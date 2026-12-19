/**
 * A report made of headings, short facts and tables, written once and saved as Excel, Word or
 * PDF by the renderers next to this file. Text is already translated.
 */

/** Colour hint for a cell: good (green), warn (amber), bad (red), muted (grey). */
export type Tone = "good" | "warn" | "bad" | "muted";

export type CellValue = string | number | null;
export type Cell = CellValue | { value: CellValue; tone?: Tone; bold?: boolean };

export interface ReportTable {
  kind: "table";
  title: string;
  /** Excel only: put the table on its own sheet with this name instead of the first sheet. */
  sheet?: string;
  headers: string[];
  rows: Cell[][];
  /** Decimal places of number columns, by column; omitted columns show numbers as they are. */
  decimals?: (number | undefined)[];
  /** Relative column widths, by column. */
  widths?: number[];
  /** Column indexes to align left (the rest are centred). */
  leftAligned?: number[];
}

export interface ReportParagraphs {
  kind: "paragraphs";
  title: string;
  lines: string[];
}

export type ReportSection = ReportTable | ReportParagraphs;

export interface TableReport {
  title: string;
  subtitle?: string;
  /** Label–value pairs shown under the title. */
  facts: [string, string][];
  sections: ReportSection[];
  /** Small print at the end, e.g. "Made with Qoreksiin". */
  footer: string;
  /** Wide tables fit better across the page. */
  landscape?: boolean;
  /** Formats numbers for the report's language (Word and PDF). */
  formatNumber: (value: number, decimals?: number) => string;
}

export const TONE_COLORS: Record<Tone, { text: string; fill: string }> = {
  good: { text: "15803D", fill: "DCFCE7" },
  warn: { text: "B45309", fill: "FEF3C7" },
  bad: { text: "B91C1C", fill: "FEE2E2" },
  muted: { text: "6B7280", fill: "F3F4F6" },
};

/** Brand colour of table headers. */
export const HEADER_FILL = "EA580C";

export function cellParts(cell: Cell): { value: CellValue; tone?: Tone; bold?: boolean } {
  return cell !== null && typeof cell === "object" ? cell : { value: cell };
}

/** The text of a cell for Word and PDF. */
export function cellText(report: TableReport, cell: Cell, decimals?: number): string {
  const { value } = cellParts(cell);
  if (value === null) return "–";
  if (typeof value === "string") return value;
  return report.formatNumber(value, decimals ?? (Number.isInteger(value) ? 0 : undefined));
}
