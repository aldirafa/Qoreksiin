import { emptySheet, isEmptySheet, newId } from "@/features/exams/document";
import type { AnswerSheet, ExamDocument } from "@/types/exam";
import type { ClassRoster, RosterStudent, RosterSummary } from "@/types/roster";

/** Highest attendance number accepted; the answer sheet has bubbles for 01–99. */
export const MAX_ABSEN = 99;
/** Most students a class can hold. */
export const MAX_STUDENTS = 200;

/** An attendance number as typed or read from a cell, or null when it is not one. */
export function parseAbsen(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number.parseInt(String(value ?? "").trim(), 10);
  return Number.isInteger(n) && n >= 1 && n <= MAX_ABSEN ? n : null;
}

/** A student without an id yet. */
export type NewStudent = Omit<RosterStudent, "id">;

/**
 * Reads students pasted or typed one per line. A line may start with an attendance number
 * ("1 Ani", "1. Ani", "01) Ani", "1<TAB>Ani"); otherwise it is just a name. When cells are pasted
 * from a spreadsheet the first non-number cell is the name. Empty lines are skipped.
 */
export function parsePastedStudents(text: string): NewStudent[] {
  const students: NewStudent[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.includes("\t")) {
      const cells = line.split("\t").map((c) => c.trim());
      const numberCell = cells.findIndex((c) => /^\d+[.)]?$/.test(c));
      const name = cells.find((c, i) => i !== numberCell && c !== "") ?? "";
      if (!name) continue;
      students.push({
        absen: numberCell >= 0 ? parseAbsen((cells[numberCell] ?? "").replace(/[.)]$/, "")) : null,
        name,
      });
      continue;
    }
    const match = /^(\d{1,3})\s*[.)\-:]?\s+(.+)$/.exec(line);
    if (match?.[1] && match[2]) {
      students.push({ absen: parseAbsen(match[1]), name: match[2].trim() });
    } else {
      students.push({ absen: null, name: line });
    }
  }
  return students;
}

/** Orders students by attendance number; students without one keep their order, at the end. */
export function sortStudents<T extends NewStudent>(students: readonly T[]): T[] {
  return students
    .map((s, i) => ({ s, i }))
    .sort((a, b) => {
      const x = a.s.absen ?? Number.POSITIVE_INFINITY;
      const y = b.s.absen ?? Number.POSITIVE_INFINITY;
      return x === y ? a.i - b.i : x - y;
    })
    .map(({ s }) => s);
}

/** Attendance numbers used by more than one student. */
export function duplicateAbsen(students: readonly NewStudent[]): number[] {
  const seen = new Set<number>();
  const dup = new Set<number>();
  for (const s of students) {
    if (s.absen === null) continue;
    if (seen.has(s.absen)) dup.add(s.absen);
    seen.add(s.absen);
  }
  return [...dup].sort((a, b) => a - b);
}

/**
 * Gives students without an attendance number the next free one after the highest in use, so the
 * whole class can be matched by number on a blank answer sheet.
 */
export function fillAbsen<T extends NewStudent>(students: readonly T[]): T[] {
  let next = Math.max(0, ...students.map((s) => s.absen ?? 0));
  return students.map((s) => (s.absen !== null || next >= MAX_ABSEN ? s : { ...s, absen: ++next }));
}

export function createRoster(
  name: string,
  students: readonly NewStudent[] = [],
  now = new Date(),
): ClassRoster {
  const stamp = now.toISOString();
  return {
    id: newId(),
    name: name.trim(),
    students: withIds(students),
    createdAt: stamp,
    updatedAt: stamp,
  };
}

export function withIds(students: readonly NewStudent[]): RosterStudent[] {
  return students.map((s) => ({ id: newId(), absen: s.absen, name: s.name.trim() }));
}

/** Students with a name; rows left empty in the editor are dropped when saving. */
export function namedStudents(roster: ClassRoster): RosterStudent[] {
  return roster.students.filter((s) => s.name.trim() !== "");
}

export function summarizeRoster(roster: ClassRoster): RosterSummary {
  return {
    id: roster.id,
    name: roster.name,
    studentCount: namedStudents(roster).length,
    updatedAt: roster.updatedAt,
  };
}

/** Folds a name for comparison: case, accents and spacing are ignored. */
export function nameKey(name: string): string {
  return name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
}

/**
 * Adds pasted or imported students to a class. A student whose name is already in the class only
 * gets the attendance number when the class had none for them; nobody is added twice.
 */
export function mergeStudents(
  current: readonly RosterStudent[],
  incoming: readonly NewStudent[],
): RosterStudent[] {
  const result = current.map((s) => ({ ...s }));
  const byName = new Map(result.map((s) => [nameKey(s.name), s]));
  for (const s of incoming) {
    const key = nameKey(s.name);
    if (!key) continue;
    const existing = byName.get(key);
    if (existing) {
      if (existing.absen === null) existing.absen = s.absen;
      continue;
    }
    const added = { id: newId(), absen: s.absen, name: s.name.trim() };
    result.push(added);
    byName.set(key, added);
  }
  return sortStudents(result);
}

/** Classes in an exam with their students, in sheet order, for "take from an old exam". */
export function rostersFromExam(doc: ExamDocument): { name: string; students: NewStudent[] }[] {
  const classes = new Map<string, NewStudent[]>();
  for (const sheet of doc.sheets) {
    if (isEmptySheet(sheet) || !sheet.name.trim()) continue;
    const cls = sheet.className.trim();
    const list = classes.get(cls) ?? [];
    list.push({ absen: sheet.absen ?? null, name: sheet.name.trim() });
    classes.set(cls, list);
  }
  return [...classes.entries()]
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
    .map(([name, students]) => ({ name, students: sortStudents(students) }));
}

/** Empty answer sheets for every student of the classes, in class then attendance order. */
export function sheetsFromRosters(
  rosters: readonly ClassRoster[],
  questionCount: number,
): AnswerSheet[] {
  return rosters.flatMap((r) =>
    sortStudents(namedStudents(r)).map((s) => ({
      ...emptySheet(questionCount),
      name: s.name.trim(),
      className: r.name,
      ...(s.absen !== null ? { absen: s.absen } : {}),
    })),
  );
}

/**
 * Adds the classes' students to an exam. Students already in it (same name and class) are skipped,
 * but get the attendance number if their sheet has none. Rows left empty are dropped.
 */
export function addRosterStudents(
  doc: ExamDocument,
  rosters: readonly ClassRoster[],
): { doc: ExamDocument; added: number } {
  const key = (name: string, cls: string) => `${nameKey(cls)}\u0000${nameKey(name)}`;
  const kept = doc.sheets.filter((s) => !isEmptySheet(s));
  const index = new Map(kept.map((s, i) => [key(s.name, s.className), i]));
  const sheets = kept.map((s) => ({ ...s }));
  let added = 0;
  for (const sheet of sheetsFromRosters(rosters, doc.answerKey.length)) {
    const at = index.get(key(sheet.name, sheet.className));
    if (at !== undefined) {
      const existing = sheets[at];
      if (existing && existing.absen === undefined && sheet.absen !== undefined) {
        existing.absen = sheet.absen;
      }
      continue;
    }
    index.set(key(sheet.name, sheet.className), sheets.length);
    sheets.push(sheet);
    added++;
  }
  return { doc: { ...doc, sheets }, added };
}

// ----------------------------------------------------------------- stored form

const FORMAT = "qoreksiin.class";
const VERSION = 1;

export function serializeRoster(roster: ClassRoster): string {
  return JSON.stringify({ format: FORMAT, version: VERSION, ...roster });
}

/** Reads a class written by `serializeRoster`, or null when the text is not one. */
export function parseRoster(text: string): ClassRoster | null {
  let root: unknown;
  try {
    root = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof root !== "object" || root === null) return null;
  const r = root as Record<string, unknown>;
  if (r.format !== FORMAT || typeof r.id !== "string" || !Array.isArray(r.students)) return null;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const now = new Date().toISOString();
  return {
    id: r.id,
    name: str(r.name),
    students: r.students
      .filter((s): s is Record<string, unknown> => typeof s === "object" && s !== null)
      .map((s) => ({
        id: typeof s.id === "string" ? s.id : newId(),
        absen: parseAbsen(s.absen),
        name: str(s.name),
      })),
    createdAt: str(r.createdAt) || now,
    updatedAt: str(r.updatedAt) || now,
  };
}
