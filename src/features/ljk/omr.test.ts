import { describe, expect, it } from "vitest";
import { applyHomography, homographyFrom } from "./homography";
import { decodeSheetCode, encodeSheetCode, MAX_EXAM_TAG, MAX_STUDENT_CODE } from "./layout";
import { readSheet, type SheetReading } from "./omr";
import { drawSheet } from "./test-sheet";

const marks = { 1: [0], 2: [1], 3: [2], 4: [3], 5: [4], 7: [1, 3], 26: [2], 50: [0], 100: [4] };

function read(image: ReturnType<typeof drawSheet>, questionCount = 100): SheetReading {
  const result = readSheet(image, { questionCount, optionCount: 5 });
  if (!result.ok) throw new Error(`not read: ${result.reason}`);
  return result;
}

describe("homography", () => {
  it("maps the four points and what lies between", () => {
    const from = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ];
    const to = [
      { x: 5, y: 5 },
      { x: 25, y: 5 },
      { x: 25, y: 25 },
      { x: 5, y: 25 },
    ];
    const h = homographyFrom(from, to);
    if (!h) throw new Error("no homography");
    expect(applyHomography(h, { x: 5, y: 5 })).toEqual({ x: 15, y: 15 });
  });
});

describe("sheet codes", () => {
  it("round-trips and rejects a flipped bit", () => {
    const bits = encodeSheetCode(37, 412);
    expect(decodeSheetCode(bits)).toEqual({ kind: "student", tag: 37, code: 412 });
    const broken = [...bits];
    broken[3] = broken[3] ? 0 : 1;
    expect(decodeSheetCode(broken)).toEqual({ kind: "unreadable" });
    expect(decodeSheetCode(bits.map(() => 0))).toEqual({ kind: "blank" });
    expect(() => encodeSheetCode(MAX_EXAM_TAG + 1, 1)).toThrow();
    expect(() => encodeSheetCode(1, MAX_STUDENT_CODE + 1)).toThrow();
  });
});

describe("readSheet", () => {
  it("reads marks on a tilted photo with a shadow and noise", () => {
    const r = read(
      drawSheet({ questionCount: 100, optionCount: 5, marks, absen: 7, noise: 18, shadow: 0.35 }),
    );
    expect(r.answers.slice(0, 7)).toEqual(["A", "B", "C", "D", "E", "", "BD"]);
    expect(r.answers[25]).toBe("C");
    expect(r.answers[49]).toBe("A");
    expect(r.answers[99]).toBe("E");
    expect(r.answers.filter(Boolean)).toHaveLength(9);
    expect(r.flags[6]).toBe("multiple");
    expect(r.code).toEqual({ kind: "blank" });
    expect(r.absen).toBe(7);
  });

  it("reads the student code of a printed sheet", () => {
    const bits = encodeSheetCode(21, 5);
    const r = read(
      drawSheet({ questionCount: 40, optionCount: 4, marks: { 1: [2] }, codeBits: bits }),
      40,
    );
    expect(r.code).toEqual({ kind: "student", tag: 21, code: 5 });
    expect(r.answers[0]).toBe("C");
    expect(r.absen).toBeNull();
  });

  it("reads a sheet photographed upside down", () => {
    const r = read(
      drawSheet({
        questionCount: 30,
        optionCount: 5,
        marks,
        absen: 23,
        // Page corners TL, TR, BR, BL land on the image's BR, BL, TL, TR.
        pageCorners: [
          { x: 850, y: 1140 },
          { x: 50, y: 1150 },
          { x: 70, y: 60 },
          { x: 830, y: 40 },
        ],
      }),
      30,
    );
    expect(r.answers.slice(0, 5)).toEqual(["A", "B", "C", "D", "E"]);
    expect(r.absen).toBe(23);
  });

  it("reads a sheet turned sideways in a landscape photo", () => {
    const r = read(
      drawSheet({
        questionCount: 10,
        optionCount: 5,
        marks,
        width: 1200,
        height: 900,
        // The top of the page is on the right of the photo.
        pageCorners: [
          { x: 1150, y: 40 },
          { x: 1160, y: 860 },
          { x: 50, y: 850 },
          { x: 40, y: 50 },
        ],
      }),
      10,
    );
    expect(r.answers.slice(0, 5)).toEqual(["A", "B", "C", "D", "E"]);
  });

  it("flags an erased mark for checking", () => {
    const r = read(
      drawSheet({ questionCount: 5, optionCount: 4, marks: { 1: [0] }, faint: { 1: [2], 2: [1] } }),
      5,
    );
    expect(r.answers.slice(0, 2)).toEqual(["A", ""]);
    expect(r.flags.slice(0, 3)).toEqual(["faint", "faint", "ok"]);
  });

  it("gives up without corner markers", () => {
    const blank = { width: 300, height: 400, data: new Uint8Array(300 * 400).fill(230) };
    expect(readSheet(blank, { questionCount: 10, optionCount: 4 })).toEqual({
      ok: false,
      reason: "noMarkers",
    });
  });
});
