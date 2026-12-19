import type { CanvasElement, Content, TDocumentDefinitions } from "pdfmake/interfaces";
import { OPTION_LETTERS } from "@/types/exam";
import {
  ABSEN,
  ANSWERS,
  absenBubbleCenter,
  bubbleCenter,
  CODE,
  codeBoxCenter,
  MARKER_SIZE,
  MARKERS,
  ORIENTATION_MARK,
  PAGE,
  questionLabelRight,
} from "./layout";

const PT = 72 / 25.4;
const pt = (mm: number) => mm * PT;

export interface LjkLabels {
  sheetTitle: string;
  name: string;
  className: string;
  absen: string;
  instructions: string;
  footer: string;
}

export interface LjkSheet {
  /** Printed name and class, or null for a blank sheet. */
  student: { name: string; className: string } | null;
  /** 0/1 per code box; empty for a blank sheet. */
  codeBits: number[];
}

export interface LjkInput {
  title: string;
  /** Subject and date, already formatted, shown under the title. */
  details: string;
  questionCount: number;
  optionCount: 4 | 5;
  sheets: LjkSheet[];
  labels: LjkLabels;
}

function square(c: { x: number; y: number }, size: number): CanvasElement {
  return {
    type: "rect",
    x: pt(c.x - size / 2),
    y: pt(c.y - size / 2),
    w: pt(size),
    h: pt(size),
    color: "#000000",
  };
}

function circle(c: { x: number; y: number }, diameter: number): CanvasElement {
  return {
    type: "ellipse",
    x: pt(c.x),
    y: pt(c.y),
    r1: pt(diameter / 2),
    r2: pt(diameter / 2),
    lineColor: "#71717A",
    lineWidth: 0.6,
  };
}

function textAt(
  text: string,
  x: number,
  y: number,
  size: number,
  extra: Record<string, unknown> = {},
): Content {
  return { text, fontSize: size, absolutePosition: { x: pt(x), y: pt(y) }, ...extra } as Content;
}

/** Roughly centres a short text on a point (Roboto glyphs are about 0.55 em wide). */
function centred(text: string, c: { x: number; y: number }, size: number, color: string): Content {
  const width = text.length * size * 0.55;
  return {
    text,
    fontSize: size,
    color,
    absolutePosition: { x: pt(c.x) - width / 2, y: pt(c.y) - size * 0.6 },
  } as Content;
}

function sheetContent(input: LjkInput, sheet: LjkSheet, first: boolean): Content[] {
  const { labels } = input;
  const shapes: CanvasElement[] = [
    ...Object.values(MARKERS).map((m) => square(m, MARKER_SIZE)),
    square(ORIENTATION_MARK, ORIENTATION_MARK.size),
  ];
  const texts: Content[] = [];

  // Header
  texts.push(textAt(input.title, 33, 9.5, 11, { bold: true }));
  texts.push(
    textAt(`${labels.sheetTitle}${input.details ? ` · ${input.details}` : ""}`, 33, 15, 7.5, {
      color: "#52525B",
    }),
  );

  sheet.codeBits.forEach((bit, i) => {
    if (bit) shapes.push(square(codeBoxCenter(i), CODE.size));
  });

  if (sheet.student) {
    texts.push(textAt(labels.name, 20, 33, 8, { color: "#52525B" }));
    texts.push(textAt(sheet.student.name, 20, 37, 13, { bold: true }));
    if (sheet.student.className) {
      texts.push(textAt(labels.className, 20, 46, 8, { color: "#52525B" }));
      texts.push(textAt(sheet.student.className, 20, 50, 11, { bold: true }));
    }
  } else {
    texts.push(textAt(labels.name, 20, 36, 9));
    shapes.push({
      type: "line",
      x1: pt(35),
      y1: pt(40),
      x2: pt(150),
      y2: pt(40),
      lineWidth: 0.6,
      lineColor: "#A1A1AA",
    });
    texts.push(textAt(labels.className, 20, 46, 9));
    shapes.push({
      type: "line",
      x1: pt(35),
      y1: pt(50),
      x2: pt(90),
      y2: pt(50),
      lineWidth: 0.6,
      lineColor: "#A1A1AA",
    });

    texts.push(textAt(labels.absen, ABSEN.columns[0] - 6, 29.5, 7.5, { bold: true }));
    for (let digit = 0; digit < 10; digit++) {
      const tens = absenBubbleCenter(0, digit);
      texts.push(centred(String(digit), { x: tens.x - 5, y: tens.y }, 7, "#52525B"));
      for (const column of [0, 1] as const) {
        const c = absenBubbleCenter(column, digit);
        shapes.push(circle(c, ABSEN.diameter));
        texts.push(centred(String(digit), c, 5.5, "#A1A1AA"));
      }
    }
  }

  texts.push({
    text: labels.instructions,
    fontSize: 7.5,
    color: "#52525B",
    absolutePosition: { x: pt(20), y: pt(60) },
    width: pt(135),
  } as Content);

  // Answer grid
  for (let q = 1; q <= input.questionCount; q++) {
    const label = questionLabelRight(q);
    const number = String(q);
    texts.push({
      text: number,
      fontSize: 8,
      bold: true,
      absolutePosition: { x: pt(label.x) - number.length * 8 * 0.56, y: pt(label.y) - 8 * 0.6 },
    } as Content);
    for (let o = 0; o < input.optionCount; o++) {
      const c = bubbleCenter(q, o);
      shapes.push(circle(c, ANSWERS.diameter));
      texts.push(centred(OPTION_LETTERS[o] as string, c, 6.5, "#A1A1AA"));
    }
  }

  texts.push(textAt(labels.footer, 33, 289, 6.5, { color: "#A1A1AA" }));

  // Everything is placed absolutely; an empty text in the flow starts each new page.
  return [
    ...(first ? [] : [{ text: "", pageBreak: "before" as const }]),
    { canvas: shapes, absolutePosition: { x: 0, y: 0 } },
    ...texts,
  ];
}

/** The answer sheets as one PDF, one page per sheet. */
export function ljkDefinition(input: LjkInput): TDocumentDefinitions {
  return {
    info: { title: input.title, creator: "Qoreksiin", producer: "Qoreksiin" },
    pageSize: { width: pt(PAGE.width), height: pt(PAGE.height) },
    pageMargins: [0, 0, 0, 0],
    defaultStyle: { font: "Roboto" },
    content: input.sheets.flatMap((s, i) => sheetContent(input, s, i === 0)),
  };
}

export async function ljkPdf(input: LjkInput): Promise<Blob> {
  const { createPdf } = await import("@/features/reports/render-pdf");
  return createPdf(ljkDefinition(input));
}
