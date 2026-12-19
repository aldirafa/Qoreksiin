import { describe, expect, it } from "vitest";
import { createDocument } from "@/features/exams/document";
import { parseExam, serializeExam } from "@/features/exams/exam-file";
import type { ClassRoster } from "@/types/roster";
import {
  addRosterStudents,
  createRoster,
  duplicateAbsen,
  fillAbsen,
  mergeStudents,
  parsePastedStudents,
  parseRoster,
  rostersFromExam,
  serializeRoster,
  sheetsFromRosters,
  sortStudents,
} from "./roster";
import { localRosterStore } from "./store";

const plain = (list: { absen: number | null; name: string }[]) =>
  list.map(({ absen, name }) => ({ absen, name }));

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, v),
  };
}

describe("parsePastedStudents", () => {
  it("reads numbered and plain lines", () => {
    expect(
      parsePastedStudents("1. Ani Rahma\n2) Budi\n\n 03  Citra Dewi \nDodi\n12 - Eka"),
    ).toEqual([
      { absen: 1, name: "Ani Rahma" },
      { absen: 2, name: "Budi" },
      { absen: 3, name: "Citra Dewi" },
      { absen: null, name: "Dodi" },
      { absen: 12, name: "Eka" },
    ]);
  });

  it("reads cells pasted from a spreadsheet", () => {
    expect(parsePastedStudents("1\tAni\tVII-A\r\n2.\tBudi\n\tCitra")).toEqual([
      { absen: 1, name: "Ani" },
      { absen: 2, name: "Budi" },
      { absen: null, name: "Citra" },
    ]);
  });

  it("ignores numbers outside 1–99", () => {
    expect(parsePastedStudents("150 Ani")).toEqual([{ absen: null, name: "Ani" }]);
  });
});

describe("class list helpers", () => {
  it("sorts by attendance number, keeping unnumbered students last in order", () => {
    const sorted = sortStudents([
      { absen: null, name: "X" },
      { absen: 3, name: "C" },
      { absen: 1, name: "A" },
      { absen: null, name: "Y" },
    ]);
    expect(sorted.map((s) => s.name)).toEqual(["A", "C", "X", "Y"]);
  });

  it("finds duplicate numbers and fills missing ones", () => {
    const list = [
      { absen: 2, name: "A" },
      { absen: 2, name: "B" },
      { absen: null, name: "C" },
    ];
    expect(duplicateAbsen(list)).toEqual([2]);
    expect(fillAbsen(list).map((s) => s.absen)).toEqual([2, 2, 3]);
  });

  it("merges new students without duplicating names", () => {
    const current = createRoster("7A", [
      { absen: 1, name: "Ani" },
      { absen: null, name: "Budi" },
    ]).students;
    const merged = mergeStudents(current, [
      { absen: 2, name: "budi " },
      { absen: 3, name: "Citra" },
      { absen: 9, name: "ANI" },
    ]);
    expect(plain(merged)).toEqual([
      { absen: 1, name: "Ani" },
      { absen: 2, name: "Budi" },
      { absen: 3, name: "Citra" },
    ]);
  });

  it("round-trips through its stored form", () => {
    const roster = createRoster("VII-A", [{ absen: 1, name: "Ani" }]);
    expect(parseRoster(serializeRoster(roster))).toEqual(roster);
    expect(parseRoster("{}")).toBeNull();
    expect(parseRoster("not json")).toBeNull();
  });
});

describe("class lists and exams", () => {
  const a: ClassRoster = createRoster("7A", [
    { absen: 2, name: "Budi" },
    { absen: 1, name: "Ani" },
    { absen: null, name: " " },
  ]);
  const b: ClassRoster = createRoster("7B", [{ absen: null, name: "Citra" }]);

  it("makes empty sheets in class and attendance order", () => {
    const sheets = sheetsFromRosters([a, b], 3);
    expect(
      sheets.map(({ name, className, absen, answers }) => ({ name, className, absen, answers })),
    ).toEqual([
      { name: "Ani", className: "7A", absen: 1, answers: ["", "", ""] },
      { name: "Budi", className: "7A", absen: 2, answers: ["", "", ""] },
      { name: "Citra", className: "7B", absen: undefined, answers: ["", "", ""] },
    ]);
  });

  it("adds only students not yet in the exam and drops empty rows", () => {
    const doc = createDocument({
      title: "",
      answerKey: ["A", "B"],
      sheets: [
        { id: "x", name: "ani", className: "7a", answers: ["A", ""] },
        { id: "e", name: "", className: "", answers: ["", ""] },
      ],
    });
    const { doc: next, added } = addRosterStudents(doc, [a]);
    expect(added).toBe(1);
    expect(next.sheets.map((s) => [s.name, s.absen, s.answers])).toEqual([
      ["ani", 1, ["A", ""]],
      ["Budi", 2, ["", ""]],
    ]);
  });

  it("groups an exam's students into classes", () => {
    const doc = createDocument({
      title: "",
      answerKey: ["A"],
      sheets: [
        { id: "1", name: "Budi", className: "7A", absen: 2, answers: [""] },
        { id: "2", name: "Citra", className: "7B", answers: ["A"] },
        { id: "3", name: "Ani", className: "7A", absen: 1, answers: [""] },
        { id: "4", name: "", className: "", answers: [""] },
      ],
    });
    expect(rostersFromExam(doc)).toEqual([
      {
        name: "7A",
        students: [
          { absen: 1, name: "Ani" },
          { absen: 2, name: "Budi" },
        ],
      },
      { name: "7B", students: [{ absen: null, name: "Citra" }] },
    ]);
  });

  it("keeps attendance numbers in exam files", () => {
    const doc = createDocument({ title: "", questionCount: 1, sheets: sheetsFromRosters([a], 1) });
    const back = parseExam(serializeExam(doc), { keepIds: true });
    expect(back.sheets.map((s) => s.absen)).toEqual([1, 2]);
  });
});

describe("localRosterStore", () => {
  it("saves, lists by name, and removes classes", async () => {
    const store = localRosterStore(memoryStorage());
    const b = createRoster("VII-B", [{ absen: 1, name: "Ani" }]);
    const a = createRoster("VII-A", [
      { absen: 1, name: "Budi" },
      { absen: 2, name: "" },
    ]);
    await store.save(b);
    await store.save(a);
    expect((await store.list()).map((s) => [s.name, s.studentCount])).toEqual([
      ["VII-A", 1],
      ["VII-B", 1],
    ]);
    expect(await store.get(a.id)).toEqual(a);
    expect((await store.all()).map((r) => r.name)).toEqual(["VII-A", "VII-B"]);
    await store.remove(a.id);
    expect((await store.list()).map((s) => s.name)).toEqual(["VII-B"]);
  });
});
