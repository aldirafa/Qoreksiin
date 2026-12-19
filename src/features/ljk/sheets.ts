import { emptySheet, isEmptySheet } from "@/features/exams/document";
import type { AnswerSheet, ExamDocument } from "@/types/exam";
import { encodeSheetCode, MAX_EXAM_TAG, MAX_STUDENT_CODE } from "./layout";
import type { LjkSheet } from "./ljk-pdf";
import type { SheetReading } from "./omr";

/** Sheets that can get a personalised LJK: named students. */
export function namedSheets(doc: ExamDocument): AnswerSheet[] {
  return doc.sheets.filter((s) => s.name.trim() !== "");
}

/**
 * Gives the exam a tag and every listed sheet a student code, keeping codes already handed out
 * (sheets printed earlier must still be recognised). Returns the same document when nothing changes.
 */
export function assignSheetCodes(
  doc: ExamDocument,
  sheetIds: readonly string[],
  random: () => number = Math.random,
): ExamDocument {
  const existing = doc.ljk;
  const tag = existing?.tag ?? 1 + Math.floor(random() * MAX_EXAM_TAG);
  const codes: Record<string, number> = { ...existing?.codes };
  // Codes of deleted students are dropped so their numbers can be reused.
  const ids = new Set(doc.sheets.map((s) => s.id));
  for (const id of Object.keys(codes)) if (!ids.has(id)) delete codes[id];

  const used = new Set(Object.values(codes));
  let next = 1;
  let changed = !existing || Object.keys(codes).length !== Object.keys(existing.codes).length;
  for (const id of sheetIds) {
    if (codes[id] !== undefined) continue;
    while (used.has(next)) next++;
    if (next > MAX_STUDENT_CODE) throw new RangeError("Too many students for sheet codes");
    codes[id] = next;
    used.add(next);
    changed = true;
  }
  return changed ? { ...doc, ljk: { tag, codes } } : doc;
}

/** What to print: one personalised sheet per listed student, then `blankCount` blank ones. */
export function sheetsToPrint(
  doc: ExamDocument,
  sheetIds: readonly string[],
  blankCount: number,
): LjkSheet[] {
  const byId = new Map(doc.sheets.map((s) => [s.id, s]));
  const named: LjkSheet[] = [];
  for (const id of sheetIds) {
    const sheet = byId.get(id);
    const code = doc.ljk?.codes[id];
    if (!sheet || !doc.ljk || code === undefined) continue;
    named.push({
      student: { name: sheet.name, className: sheet.className },
      codeBits: encodeSheetCode(doc.ljk.tag, code),
    });
  }
  const blank: LjkSheet[] = Array.from({ length: blankCount }, () => ({
    student: null,
    codeBits: [],
  }));
  return [...named, ...blank];
}

/** Who a scanned sheet belongs to. */
export type SheetMatch =
  /** A personalised sheet of this exam, or a blank one matched by attendance number. */
  | { kind: "student"; sheetId: string; via: "code" | "absen" | "name" }
  /** A blank sheet whose attendance number has no student yet: becomes a new sheet. */
  | { kind: "new"; absen: number | null }
  /** A personalised sheet printed for another exam. */
  | { kind: "otherExam" }
  /** The code boxes could not be read, or name a student no longer in the exam. */
  | { kind: "unknownCode" };

/**
 * Finds the student of a reading. A blank sheet's attendance number `n` is the student of
 * `className` (or of the whole exam when no class is given) with that number when the sheets carry
 * numbers from a saved class list, otherwise the n-th student in the order of the exam.
 */
export function matchReading(
  doc: ExamDocument,
  reading: SheetReading,
  className: string,
): SheetMatch {
  const { code } = reading;
  if (code.kind === "student") {
    if (!doc.ljk || code.tag !== doc.ljk.tag) return { kind: "otherExam" };
    const id = Object.entries(doc.ljk.codes).find(([, c]) => c === code.code)?.[0];
    return id && doc.sheets.some((s) => s.id === id)
      ? { kind: "student", sheetId: id, via: "code" }
      : { kind: "unknownCode" };
  }
  if (code.kind === "unreadable") return { kind: "unknownCode" };

  const absen = reading.absen;
  if (absen === null || absen < 1) return { kind: "new", absen };
  const cls = className.trim();
  const inClass = doc.sheets.filter(
    (s) => !isEmptySheet(s) && (cls === "" || s.className.trim() === cls),
  );
  // Students from a saved class list carry their attendance number; otherwise the n-th student.
  const sheet = inClass.some((s) => s.absen !== undefined)
    ? inClass.find((s) => s.absen === absen)
    : inClass[absen - 1];
  return sheet ? { kind: "student", sheetId: sheet.id, via: "absen" } : { kind: "new", absen };
}

/** A checked reading the teacher accepts. */
export interface AcceptedReading {
  /** Existing sheet to fill, or null to add a new one. */
  sheetId: string | null;
  /** Name and class for a new sheet. */
  name: string;
  className: string;
  answers: string[];
}

/** Writes accepted readings into the exam's answer sheets. */
export function applyReadings(
  doc: ExamDocument,
  readings: readonly AcceptedReading[],
): ExamDocument {
  const count = doc.answerKey.length;
  const sized = (answers: readonly string[]) =>
    Array.from({ length: count }, (_, i) => answers[i] ?? "");
  const updates = new Map<string, string[]>();
  const added: AnswerSheet[] = [];
  for (const r of readings) {
    if (r.sheetId) updates.set(r.sheetId, sized(r.answers));
    else
      added.push({
        ...emptySheet(count),
        name: r.name,
        className: r.className,
        answers: sized(r.answers),
      });
  }
  const sheets = doc.sheets.map((s) => {
    const answers = updates.get(s.id);
    return answers ? { ...s, answers } : s;
  });
  // A trailing empty row left for typing is replaced rather than kept above the new sheets.
  const kept =
    added.length > 0 ? sheets.filter((s, i) => i < sheets.length - 1 || !isEmptySheet(s)) : sheets;
  return { ...doc, sheets: [...kept, ...added] };
}

/** Whether a sheet already holds answers (so a scan would overwrite them). */
export function hasAnswers(sheet: AnswerSheet): boolean {
  return sheet.answers.some((a) => a !== "");
}

/** Lower case letters and digits only, single spaces: "Ani  R." and "ani r" compare equal. */
function nameKey(name: string): string {
  return name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * Finds the student whose name was read from a photo. An exact name wins (in the given class when
 * there are several); otherwise a single student whose name contains every word read, where a
 * word of three letters or more may be the start of a longer one ("Ani Rahma" finds "Ani
 * Rahmawati"). Null when nobody, or more than one student, fits.
 */
export function findStudentByName(
  doc: ExamDocument,
  name: string,
  className: string | null,
): string | null {
  const key = nameKey(name);
  if (!key) return null;
  const cls = className ? nameKey(className) : "";
  const named = doc.sheets.filter((s) => nameKey(s.name) !== "");
  const pick = (list: AnswerSheet[]) => {
    if (list.length === 1) return list[0]?.id ?? null;
    if (list.length > 1 && cls) {
      const inClass = list.filter((s) => nameKey(s.className) === cls);
      if (inClass.length === 1) return inClass[0]?.id ?? null;
    }
    return null;
  };
  const exact = named.filter((s) => nameKey(s.name) === key);
  if (exact.length > 0) return pick(exact);
  const words = key.split(" ");
  const partial = named.filter((s) => {
    const theirs = nameKey(s.name).split(" ");
    return words.every((w) => theirs.some((t) => t === w || (w.length >= 3 && t.startsWith(w))));
  });
  return pick(partial);
}
