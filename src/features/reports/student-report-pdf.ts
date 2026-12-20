import type { Content, TDocumentDefinitions } from "pdfmake/interfaces";
import type { StudentResult } from "@/types/exam";
import { type StudentReportLabels, studentSummary } from "./student-report";

const STATUS_COLOR = { correct: "#15803D", wrong: "#B91C1C", blank: "#6B7280" } as const;
const STATUS_FILL = { correct: "#DCFCE7", wrong: "#FEE2E2", blank: "#F3F4F6" } as const;

function studentContent(
  result: StudentResult,
  labels: StudentReportLabels,
  first: boolean,
): Content[] {
  const f = labels.format;
  return [
    { text: result.name, style: "title", pageBreak: first ? undefined : "before" },
    {
      text: [
        { text: labels.subtitle, italics: true },
        result.className ? ` · ${labels.className} ${result.className}` : "",
      ],
      style: "subtitle",
    },
    { text: labels.summary, style: "heading" },
    { text: labels.rulesNote, style: "note" },
    {
      table: {
        widths: ["auto", "auto"],
        body: studentSummary(result, labels).map(([label, value]) => [
          label,
          { text: value, bold: true },
        ]),
      },
      layout: "noBorders",
    },
    { text: labels.breakdown, style: "heading" },
    {
      table: {
        headerRows: 1,
        widths: ["*", "*", "*", "*", "*"],
        body: [
          [labels.question, labels.answer, labels.key, labels.result, labels.points].map((h) => ({
            text: h,
            bold: true,
            fillColor: "#FFEDD5",
            alignment: "center" as const,
          })),
          ...result.answers.map((a) => [
            { text: String(a.questionNumber), alignment: "center" as const },
            { text: a.answer || "—", alignment: "center" as const },
            { text: a.key, alignment: "center" as const },
            {
              text: labels.status[a.status],
              bold: true,
              color: STATUS_COLOR[a.status],
              fillColor: STATUS_FILL[a.status],
              alignment: "center" as const,
            },
            { text: f(a.points), alignment: "center" as const },
          ]),
        ],
      },
      layout: {
        hLineColor: () => "#D4D4D8",
        vLineColor: () => "#D4D4D8",
        hLineWidth: () => 0.5,
        vLineWidth: () => 0.5,
      },
      fontSize: 9,
    },
    ...objectiveContent(result, labels),
    { text: labels.footer, style: "footer" },
  ];
}

function objectiveContent(result: StudentResult, labels: StudentReportLabels): Content[] {
  const o = labels.objectives;
  const rows = o ? o.rows(result) : [];
  if (!o || rows.length === 0) return [];
  return [
    { text: o.title, style: "heading" },
    {
      table: {
        headerRows: 1,
        widths: ["auto", "*", "auto", "auto"],
        body: [
          o.headers.map((h) => ({ text: h, bold: true, fillColor: "#FFEDD5" })),
          ...rows.map(({ cells: [code, description, percent, status], achieved }) => [
            { text: code, bold: true },
            description,
            { text: percent, alignment: "center" as const },
            {
              text: status,
              bold: true,
              alignment: "center" as const,
              ...(achieved === null
                ? {}
                : achieved
                  ? { color: "#15803D", fillColor: "#DCFCE7" }
                  : { color: "#B91C1C", fillColor: "#FEE2E2" }),
            },
          ]),
        ],
      },
      layout: {
        hLineColor: () => "#D4D4D8",
        vLineColor: () => "#D4D4D8",
        hLineWidth: () => 0.5,
        vLineWidth: () => 0.5,
      },
      fontSize: 9,
    },
  ];
}

/** Every student's report in one PDF, each starting on a new page. */
export function studentsPdfDefinition(
  results: readonly StudentResult[],
  labels: StudentReportLabels,
  title: string,
): TDocumentDefinitions {
  return {
    info: { title, creator: "Qoreksiin", producer: "Qoreksiin" },
    pageSize: "A4",
    pageMargins: [40, 40, 40, 40],
    defaultStyle: { font: "Roboto", fontSize: 10 },
    styles: {
      title: { fontSize: 18, bold: true, margin: [0, 0, 0, 2] },
      subtitle: { color: "#6B7280", margin: [0, 0, 0, 12] },
      heading: { fontSize: 12, bold: true, margin: [0, 12, 0, 4] },
      note: { color: "#6B7280", fontSize: 9, margin: [0, 0, 0, 6] },
      footer: { color: "#9CA3AF", fontSize: 8, margin: [0, 16, 0, 0] },
    },
    content: results.flatMap((r, i) => studentContent(r, labels, i === 0)),
  };
}

export async function studentsReportPdf(
  results: readonly StudentResult[],
  labels: StudentReportLabels,
  title: string,
): Promise<Blob> {
  const { createPdf } = await import("./render-pdf");
  return createPdf(studentsPdfDefinition(results, labels, title));
}
