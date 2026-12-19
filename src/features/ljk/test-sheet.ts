/**
 * Draws a synthetic photo of a filled-in answer sheet, for tests. Every pixel is mapped back to
 * page millimetres and coloured from the same layout the generator prints.
 */
import { applyHomography, homographyFrom, type Point } from "./homography";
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
} from "./layout";
import type { GrayImage } from "./omr";

export interface SyntheticSheet {
  questionCount: number;
  optionCount: 4 | 5;
  /** Marked options (0 = A) per question (1-based). */
  marks?: Record<number, number[]>;
  /** Faint (erased) options per question. */
  faint?: Record<number, number[]>;
  /** 0/1 per code box, for a sheet printed for one student. */
  codeBits?: number[];
  /** Attendance number to bubble on a blank sheet. */
  absen?: number;
  width?: number;
  height?: number;
  /** Where the page corners land in the image (TL, TR, BR, BL), in pixels. */
  pageCorners?: Point[];
  /** Noise amplitude, 0–255. */
  noise?: number;
  /** Brightness drop from left to right, 0–1 (a shadow). */
  shadow?: number;
}

function inSquare(p: Point, c: Point, size: number) {
  return Math.abs(p.x - c.x) <= size / 2 && Math.abs(p.y - c.y) <= size / 2;
}

function dist(p: Point, c: Point) {
  return Math.hypot(p.x - c.x, p.y - c.y);
}

/** Small deterministic random numbers. */
function random(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function pageShade(sheet: SyntheticSheet, p: Point): number {
  if (p.x < 0 || p.y < 0 || p.x > PAGE.width || p.y > PAGE.height) return 60; // the desk
  for (const m of Object.values(MARKERS)) if (inSquare(p, m, MARKER_SIZE)) return 15;
  if (inSquare(p, ORIENTATION_MARK, ORIENTATION_MARK.size)) return 15;

  if (sheet.codeBits) {
    for (let i = 0; i < sheet.codeBits.length; i++) {
      if (sheet.codeBits[i] && inSquare(p, codeBoxCenter(i), CODE.size)) return 20;
    }
  } else {
    const r = ABSEN.diameter / 2;
    for (const column of [0, 1] as const) {
      for (let digit = 0; digit < 10; digit++) {
        const c = absenBubbleCenter(column, digit);
        const d = dist(p, c);
        const wanted =
          sheet.absen !== undefined &&
          (column === 0 ? Math.floor(sheet.absen / 10) : sheet.absen % 10) === digit;
        if (wanted && d <= r * 0.95) return 70;
        if (Math.abs(d - r) < 0.15) return 140;
      }
    }
  }

  const r = ANSWERS.diameter / 2;
  for (let q = 1; q <= sheet.questionCount; q++) {
    const first = bubbleCenter(q, 0);
    if (Math.abs(p.y - first.y) > r + 0.5 || p.x < first.x - r - 6 || p.x > first.x + 34) continue;
    for (let o = 0; o < sheet.optionCount; o++) {
      const c = bubbleCenter(q, o);
      const d = dist(p, c);
      if (d > r + 0.3) continue;
      if (sheet.marks?.[q]?.includes(o) && d <= r * 0.95) return 75;
      if (sheet.faint?.[q]?.includes(o) && d <= r * 0.9) return 185;
      if (Math.abs(d - r) < 0.15) return 140;
      // The printed letter: a light grey patch in the middle.
      if (d < r * 0.35) return 200;
    }
  }
  return 240;
}

export function drawSheet(sheet: SyntheticSheet, seed = 1): GrayImage {
  const width = sheet.width ?? 900;
  const height = sheet.height ?? 1200;
  const corners = sheet.pageCorners ?? [
    { x: 60, y: 50 },
    { x: 840, y: 70 },
    { x: 860, y: 1150 },
    { x: 40, y: 1130 },
  ];
  const pagePoints = [
    { x: 0, y: 0 },
    { x: PAGE.width, y: 0 },
    { x: PAGE.width, y: PAGE.height },
    { x: 0, y: PAGE.height },
  ];
  const toPage = homographyFrom(corners, pagePoints);
  if (!toPage) throw new Error("bad corners");
  const rnd = random(seed);
  const data = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = applyHomography(toPage, { x: x + 0.5, y: y + 0.5 });
      let v = pageShade(sheet, p);
      v *= 1 - (sheet.shadow ?? 0) * (x / width);
      v += ((rnd() - 0.5) * 2 * (sheet.noise ?? 0)) | 0;
      data[y * width + x] = Math.max(0, Math.min(255, Math.round(v)));
    }
  }
  return { width, height, data };
}
