/**
 * Geometry of the Qoreksiin answer sheet (LJK), in millimetres on A4 portrait, origin at the
 * top-left corner of the page. The PDF generator draws from these numbers and the reader looks
 * for marks at the same places, so the two always agree.
 */

export const PAGE = { width: 210, height: 297 } as const;

/** Most questions on one sheet. */
export const MAX_SHEET_QUESTIONS = 100;

/** Solid square corner markers used to find and straighten the sheet. */
export const MARKER_SIZE = 8;
export const MARKERS = {
  topLeft: { x: 15, y: 15 },
  topRight: { x: 195, y: 15 },
  bottomRight: { x: 195, y: 282 },
  bottomLeft: { x: 15, y: 282 },
} as const;

/** A smaller square next to the top-left marker that tells which way up the sheet is. */
export const ORIENTATION_MARK = { x: 27, y: 15, size: 4 } as const;

/**
 * Sheet code: a row of boxes that are filled on sheets printed for one student. Six bits of exam
 * tag, nine bits of student code, one even-parity bit. All empty means a blank sheet.
 */
export const CODE = {
  y: 24,
  x: 100,
  pitch: 5.5,
  size: 4,
  tagBits: 6,
  codeBits: 9,
} as const;
export const CODE_BOXES = CODE.tagBits + CODE.codeBits + 1;
export const MAX_STUDENT_CODE = 2 ** CODE.codeBits - 1;
export const MAX_EXAM_TAG = 2 ** CODE.tagBits - 1;

export function codeBoxCenter(i: number): { x: number; y: number } {
  return { x: CODE.x + i * CODE.pitch, y: CODE.y };
}

/** Bubbles for the two digits of the attendance number (nomor absen), on blank sheets. */
export const ABSEN = {
  /** Centre x of the tens and ones columns. */
  columns: [174, 182],
  top: 36,
  pitch: 4.6,
  diameter: 3.8,
} as const;

export function absenBubbleCenter(column: 0 | 1, digit: number): { x: number; y: number } {
  return { x: ABSEN.columns[column], y: ABSEN.top + digit * ABSEN.pitch };
}

/** Answer bubbles: four columns of 25 questions. */
export const ANSWERS = {
  columns: 4,
  rows: 25,
  left: 20,
  columnWidth: 45,
  /** From the column's left edge to the centre of the first bubble. */
  firstBubble: 11,
  optionPitch: 6.5,
  top: 88,
  rowPitch: 7.6,
  diameter: 4.6,
} as const;

/** Centre of the bubble for `question` (1-based) and `option` (0 = A). */
export function bubbleCenter(question: number, option: number): { x: number; y: number } {
  const q = question - 1;
  const column = Math.floor(q / ANSWERS.rows);
  const row = q % ANSWERS.rows;
  return {
    x:
      ANSWERS.left +
      column * ANSWERS.columnWidth +
      ANSWERS.firstBubble +
      option * ANSWERS.optionPitch,
    y: ANSWERS.top + row * ANSWERS.rowPitch,
  };
}

/** Where a question number is printed: right edge of the label. */
export function questionLabelRight(question: number): { x: number; y: number } {
  const first = bubbleCenter(question, 0);
  return { x: first.x - ANSWERS.diameter / 2 - 1.2, y: first.y };
}

// ----------------------------------------------------------------- sheet codes

/** The boxes to fill for a student code on an exam, as 0/1 per box. */
export function encodeSheetCode(tag: number, code: number): number[] {
  if (tag < 1 || tag > MAX_EXAM_TAG) throw new RangeError(`tag ${tag}`);
  if (code < 1 || code > MAX_STUDENT_CODE) throw new RangeError(`code ${code}`);
  const bits: number[] = [];
  for (let i = CODE.tagBits - 1; i >= 0; i--) bits.push((tag >> i) & 1);
  for (let i = CODE.codeBits - 1; i >= 0; i--) bits.push((code >> i) & 1);
  bits.push(bits.reduce((a, b) => a + b, 0) % 2);
  return bits;
}

export type DecodedCode =
  { kind: "blank" } | { kind: "student"; tag: number; code: number } | { kind: "unreadable" };

/** Reads the boxes back. A parity error or a zero tag/code makes it unreadable. */
export function decodeSheetCode(bits: readonly number[]): DecodedCode {
  if (bits.every((b) => b === 0)) return { kind: "blank" };
  if (bits.length !== CODE_BOXES) return { kind: "unreadable" };
  const parity = bits.slice(0, -1).reduce((a, b) => a + b, 0) % 2;
  if (parity !== bits.at(-1)) return { kind: "unreadable" };
  let tag = 0;
  let code = 0;
  for (let i = 0; i < CODE.tagBits; i++) tag = (tag << 1) | (bits[i] ?? 0);
  for (let i = 0; i < CODE.codeBits; i++) code = (code << 1) | (bits[CODE.tagBits + i] ?? 0);
  if (tag === 0 || code === 0) return { kind: "unreadable" };
  return { kind: "student", tag, code };
}
