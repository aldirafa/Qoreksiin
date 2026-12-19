import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import JSZip from "jszip";
import type { StudentResult } from "@/types/exam";

/** Text used in the report, already translated. */
export interface StudentReportLabels {
  subtitle: string;
  className: string;
  summary: string;
  correct: string;
  wrong: string;
  blank: string;
  score: string;
  mark: string;
  /** One line describing the scoring rules, e.g. "Standar · nilai 0–100 · KKM 75". */
  rulesNote: string;
  /** Status row, or null when the exam has no passing mark. */
  passing: { label: string; passed: string; notPassed: string } | null;
  points: string;
  /** Formats numbers for the report's language. */
  format: (n: number) => string;
  breakdown: string;
  question: string;
  answer: string;
  key: string;
  result: string;
  status: Record<StudentResult["answers"][number]["status"], string>;
  footer: string;
  /** Achievement per learning objective, when the exam has objectives. */
  objectives?: ObjectiveLabels | null;
}

/** The learning objective part of a student report. */
export interface ObjectiveLabels {
  title: string;
  /** Column headers: code, objective, achievement, status. */
  headers: [string, string, string, string];
  /** One row per objective, already formatted; `achieved` colours the status. */
  rows: (
    result: StudentResult,
  ) => { cells: [string, string, string, string]; achieved: boolean | null }[];
}

const STATUS_COLOR = { correct: "15803D", wrong: "B91C1C", blank: "6B7280" } as const;
const STATUS_FILL = { correct: "DCFCE7", wrong: "FEE2E2", blank: "F3F4F6" } as const;
const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: "auto" };

function cell(text: string, opts: { bold?: boolean; color?: string; fill?: string } = {}) {
  return new TableCell({
    shading: opts.fill ? { type: ShadingType.CLEAR, color: "auto", fill: opts.fill } : undefined,
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text, bold: opts.bold, color: opts.color })],
      }),
    ],
  });
}

/** Summary rows of a student report: label and value. */
export function studentSummary(
  result: StudentResult,
  labels: StudentReportLabels,
): [string, string][] {
  const f = labels.format;
  const summary: [string, string][] = [
    [labels.correct, f(result.correct)],
    [labels.wrong, f(result.wrong)],
    [labels.blank, f(result.blank)],
    [labels.score, `${f(result.score)} / ${f(result.maxScore)}`],
    [labels.mark, f(result.mark)],
  ];
  if (labels.passing && result.passed !== null) {
    summary.push([
      labels.passing.label,
      result.passed ? labels.passing.passed : labels.passing.notPassed,
    ]);
  }
  return summary;
}

function studentChildren(
  result: StudentResult,
  labels: StudentReportLabels,
): (Paragraph | Table)[] {
  const f = labels.format;
  const summary = studentSummary(result, labels);
  return [
    new Paragraph({ text: result.name, heading: HeadingLevel.HEADING_1 }),
    new Paragraph({
      spacing: { after: 300 },
      children: [
        new TextRun({ text: labels.subtitle, color: "6B7280", italics: true }),
        ...(result.className
          ? [
              new TextRun({
                text: ` · ${labels.className} ${result.className}`,
                color: "6B7280",
              }),
            ]
          : []),
      ],
    }),
    new Paragraph({ text: labels.summary, heading: HeadingLevel.HEADING_2 }),
    new Paragraph({
      spacing: { after: 120 },
      children: [new TextRun({ text: labels.rulesNote, color: "6B7280", size: 18 })],
    }),
    new Table({
      width: { size: 50, type: WidthType.PERCENTAGE },
      borders: {
        top: NO_BORDER,
        bottom: NO_BORDER,
        left: NO_BORDER,
        right: NO_BORDER,
        insideHorizontal: NO_BORDER,
        insideVertical: NO_BORDER,
      },
      rows: summary.map(
        ([label, value]) =>
          new TableRow({
            children: [
              new TableCell({ children: [new Paragraph(label)] }),
              new TableCell({
                children: [
                  new Paragraph({
                    children: [new TextRun({ text: value, bold: true })],
                  }),
                ],
              }),
            ],
          }),
      ),
    }),
    new Paragraph({
      text: labels.breakdown,
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 400, after: 160 },
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          tableHeader: true,
          children: [labels.question, labels.answer, labels.key, labels.result, labels.points].map(
            (h) => cell(h, { bold: true, fill: "FFEDD5" }),
          ),
        }),
        ...result.answers.map(
          (a) =>
            new TableRow({
              children: [
                cell(String(a.questionNumber)),
                cell(a.answer || "—"),
                cell(a.key),
                cell(labels.status[a.status], {
                  bold: true,
                  color: STATUS_COLOR[a.status],
                  fill: STATUS_FILL[a.status],
                }),
                cell(f(a.points)),
              ],
            }),
        ),
      ],
    }),
    ...objectiveChildren(result, labels),
    new Paragraph({
      spacing: { before: 400 },
      children: [new TextRun({ text: labels.footer, color: "9CA3AF", size: 16 })],
    }),
  ];
}

function objectiveChildren(
  result: StudentResult,
  labels: StudentReportLabels,
): (Paragraph | Table)[] {
  const o = labels.objectives;
  if (!o) return [];
  const rows = o.rows(result);
  if (rows.length === 0) return [];
  const left = (text: string, bold = false) =>
    new TableCell({ children: [new Paragraph({ children: [new TextRun({ text, bold })] })] });
  return [
    new Paragraph({
      text: o.title,
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 400, after: 160 },
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          tableHeader: true,
          children: o.headers.map((h) => cell(h, { bold: true, fill: "FFEDD5" })),
        }),
        ...rows.map(
          ({ cells: [code, description, percent, status], achieved }) =>
            new TableRow({
              children: [
                left(code, true),
                left(description),
                cell(percent),
                cell(status, {
                  bold: true,
                  color: achieved === null ? undefined : achieved ? "15803D" : "B91C1C",
                  fill: achieved === null ? undefined : achieved ? "DCFCE7" : "FEE2E2",
                }),
              ],
            }),
        ),
      ],
    }),
  ];
}

export function buildStudentDocument(result: StudentResult, labels: StudentReportLabels): Document {
  return new Document({
    creator: "Qoreksiin",
    title: result.name,
    sections: [{ children: studentChildren(result, labels) }],
  });
}

/** Every student's report in one document, each on a new page. */
export function buildStudentsDocument(
  results: readonly StudentResult[],
  labels: StudentReportLabels,
  title: string,
): Document {
  return new Document({
    creator: "Qoreksiin",
    title,
    sections: results.map((r) => ({ children: studentChildren(r, labels) })),
  });
}

export async function studentsReportDocx(
  results: readonly StudentResult[],
  labels: StudentReportLabels,
  title: string,
): Promise<Blob> {
  return Packer.toBlob(buildStudentsDocument(results, labels, title));
}

export async function studentReportDocx(
  result: StudentResult,
  labels: StudentReportLabels,
): Promise<Blob> {
  return Packer.toBlob(buildStudentDocument(result, labels));
}

/**
 * One .docx per student, zipped. Students of each class go in a folder named after the class
 * when there is more than one class.
 */
export async function studentReportsZip(
  results: StudentResult[],
  labels: StudentReportLabels,
): Promise<Blob> {
  const zip = new JSZip();
  const byClass = new Set(results.map((r) => r.className)).size > 1;
  const used = new Set<string>();

  for (const result of results) {
    const folder = byClass && result.className ? `${safeName(result.className)}/` : "";
    let path = `${folder}${safeName(result.name)}.docx`;
    for (let n = 2; used.has(path); n++) path = `${folder}${safeName(result.name)} (${n}).docx`;
    used.add(path);
    zip.file(path, await studentReportDocx(result, labels));
  }

  return zip.generateAsync({ type: "blob", compression: "DEFLATE" });
}

function safeName(name: string): string {
  return name.replace(/[/\\:*?"<>|]+/g, "_").trim() || "_";
}
