import { describe, expect, it } from "vitest";
import { createDocument } from "@/features/exams/document";
import type { ExamDocument } from "@/types/exam";
import { decodeSheetCode, encodeSheetCode } from "./layout";
import { ljkDefinition } from "./ljk-pdf";
import type { SheetReading } from "./omr";
import {
  applyReadings,
  assignSheetCodes,
  findStudentByName,
  matchReading,
  sheetsToPrint,
} from "./sheets";

function exam(): ExamDocument {
  return createDocument({
    title: "UH IPA",
    answerKey: ["A", "B", "C"],
    sheets: [
      { id: "s1", name: "Ani", className: "7A", answers: ["", "", ""] },
      { id: "s2", name: "Budi", className: "7A", answers: ["A", "", ""] },
      { id: "s3", name: "Citra", className: "7B", answers: ["", "", ""] },
    ],
  });
}

function reading(code: SheetReading["code"], absen: number | null = null): SheetReading {
  return {
    ok: true,
    corners: [],
    homography: [1, 0, 0, 0, 1, 0, 0, 0, 1],
    code,
    absen,
    answers: ["A", "B", "D"],
    flags: ["ok", "ok", "ok"],
    darkness: [],
  };
}

describe("assignSheetCodes", () => {
  it("gives a tag and numbers, keeps earlier ones and fills gaps", () => {
    const a = assignSheetCodes(exam(), ["s1", "s3"], () => 0.5);
    expect(a.ljk).toEqual({ tag: 32, codes: { s1: 1, s3: 2 } });
    expect(assignSheetCodes(a, ["s1", "s3"])).toBe(a);
    const b = assignSheetCodes(a, ["s2", "s1"]);
    expect(b.ljk?.codes).toEqual({ s1: 1, s3: 2, s2: 3 });
    const c = assignSheetCodes({ ...b, sheets: b.sheets.filter((s) => s.id !== "s1") }, ["s2"]);
    expect(c.ljk?.codes).toEqual({ s3: 2, s2: 3 });
  });
});

describe("sheetsToPrint and the PDF definition", () => {
  it("prints named sheets with their code, then blank ones, one page each", () => {
    const doc = assignSheetCodes(exam(), ["s1", "s2"], () => 0);
    const sheets = sheetsToPrint(doc, ["s1", "s2"], 2);
    expect(sheets).toHaveLength(4);
    expect(sheets[0]?.student?.name).toBe("Ani");
    expect(decodeSheetCode(sheets[1]?.codeBits ?? [])).toEqual({
      kind: "student",
      tag: 1,
      code: 2,
    });
    expect(sheets[3]).toEqual({ student: null, codeBits: [] });

    const def = ljkDefinition({
      title: "UH IPA",
      details: "",
      questionCount: 100,
      optionCount: 5,
      sheets,
      labels: {
        sheetTitle: "LJK",
        name: "Nama",
        className: "Kelas",
        absen: "No",
        instructions: "",
        footer: "",
      },
    });
    const content = def.content as unknown as Array<Record<string, unknown>>;
    expect(content.filter((c) => c.pageBreak === "before")).toHaveLength(3);
    const canvases = content.filter((c) => Array.isArray(c.canvas)) as Array<{ canvas: unknown[] }>;
    expect(canvases).toHaveLength(4);
    // 4 markers + orientation mark + filled code boxes + 500 answer bubbles.
    const boxes = (sheets[0]?.codeBits ?? []).filter(Boolean).length;
    expect(canvases[0]?.canvas).toHaveLength(5 + boxes + 500);
  });
});

describe("matchReading", () => {
  const doc = assignSheetCodes(exam(), ["s1", "s2", "s3"], () => 0);

  it("finds personalised sheets and rejects other exams", () => {
    expect(matchReading(doc, reading({ kind: "student", tag: 1, code: 2 }), "")).toEqual({
      kind: "student",
      sheetId: "s2",
      via: "code",
    });
    expect(matchReading(doc, reading({ kind: "student", tag: 9, code: 2 }), "").kind).toBe(
      "otherExam",
    );
    expect(matchReading(doc, reading({ kind: "student", tag: 1, code: 99 }), "").kind).toBe(
      "unknownCode",
    );
    expect(matchReading(doc, reading({ kind: "unreadable" }), "").kind).toBe("unknownCode");
  });

  it("matches blank sheets by attendance number within the class", () => {
    expect(matchReading(doc, reading({ kind: "blank" }, 2), "7A")).toEqual({
      kind: "student",
      sheetId: "s2",
      via: "absen",
    });
    expect(matchReading(doc, reading({ kind: "blank" }, 1), "7B")).toMatchObject({ sheetId: "s3" });
    expect(matchReading(doc, reading({ kind: "blank" }, 5), "7A")).toEqual({
      kind: "new",
      absen: 5,
    });
    expect(matchReading(doc, reading({ kind: "blank" }, null), "7A")).toEqual({
      kind: "new",
      absen: null,
    });
  });

  it("uses attendance numbers from a class list when the sheets have them", () => {
    const numbered: ExamDocument = {
      ...doc,
      sheets: [
        { id: "a", name: "Ani", className: "7A", absen: 1, answers: ["", "", ""] },
        { id: "c", name: "Cici", className: "7A", absen: 4, answers: ["", "", ""] },
      ],
    };
    expect(matchReading(numbered, reading({ kind: "blank" }, 4), "7A")).toMatchObject({
      sheetId: "c",
    });
    expect(matchReading(numbered, reading({ kind: "blank" }, 2), "7A")).toEqual({
      kind: "new",
      absen: 2,
    });
  });
});

describe("applyReadings", () => {
  it("fills existing sheets and adds new ones, sized to the key", () => {
    const doc = exam();
    doc.sheets.push({ id: "empty", name: "", className: "", answers: ["", "", ""] });
    const next = applyReadings(doc, [
      { sheetId: "s1", name: "", className: "", answers: ["A", "B"] },
      { sheetId: null, name: "Absen 07", className: "7A", answers: ["C", "C", "C", "D"] },
    ]);
    expect(next.sheets.map((s) => s.name)).toEqual(["Ani", "Budi", "Citra", "Absen 07"]);
    expect(next.sheets[0]?.answers).toEqual(["A", "B", ""]);
    expect(next.sheets[3]?.answers).toEqual(["C", "C", "C"]);
  });
});

it("encodes codes the reader decodes", () => {
  expect(decodeSheetCode(encodeSheetCode(63, 511))).toEqual({
    kind: "student",
    tag: 63,
    code: 511,
  });
});

describe("findStudentByName", () => {
  const doc = exam();
  doc.sheets.push(
    { id: "s4", name: "Ani Rahmawati", className: "7B", answers: ["", "", ""] },
    { id: "s5", name: "Budi", className: "7B", answers: ["", "", ""] },
  );

  it("prefers exact names, using the class to tell twins apart", () => {
    expect(findStudentByName(doc, "  ani ", null)).toBe("s1");
    expect(findStudentByName(doc, "BUDI", "7b")).toBe("s5");
    expect(findStudentByName(doc, "Budi", null)).toBeNull();
  });

  it("matches a shortened name only when one student fits", () => {
    expect(findStudentByName(doc, "Ani Rahma", null)).toBe("s4");
    expect(findStudentByName(doc, "Cit", null)).toBe("s3");
    expect(findStudentByName(doc, "Dewi", null)).toBeNull();
    expect(findStudentByName(doc, "", null)).toBeNull();
  });
});
