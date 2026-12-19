import { OPTION_LETTERS } from "@/types/exam";
import { applyHomography, type Homography, homographyFrom, type Point } from "./homography";
import {
  ABSEN,
  ANSWERS,
  absenBubbleCenter,
  bubbleCenter,
  CODE,
  CODE_BOXES,
  codeBoxCenter,
  type DecodedCode,
  decodeSheetCode,
  MARKERS,
  ORIENTATION_MARK,
  PAGE,
} from "./layout";

/**
 * Optical mark reading of the Qoreksiin answer sheet. The four corner markers are found in a
 * thresholded image, a homography maps the sheet's millimetres to pixels, and each bubble's
 * darkness is measured against the paper around it. Pure TypeScript, so it runs in a worker and
 * in tests.
 */

export interface GrayImage {
  width: number;
  height: number;
  /** One byte per pixel, 0 = black, 255 = white. */
  data: Uint8Array;
}

/** A bubble at least this dark (0–1) is marked. */
export const MARK_THRESHOLD = 0.35;
/** A bubble this dark but below the mark threshold is worth a second look (erased, faint). */
export const FAINT_THRESHOLD = 0.18;
/** A code box at least this dark is filled. */
const BOX_THRESHOLD = 0.5;

export type MarkFlag = "ok" | "faint" | "multiple";

export interface SheetReading {
  ok: true;
  /** Corner marker centres in the image: top-left, top-right, bottom-right, bottom-left. */
  corners: Point[];
  /** Maps page millimetres to image pixels. */
  homography: Homography;
  code: DecodedCode;
  /** Attendance number 0–99 from the bubbles on a blank sheet, or null. */
  absen: number | null;
  /** Per question: "" (blank), a letter, or several letters when more than one is marked. */
  answers: string[];
  /** Per question: whether the reading needs the teacher's eye. */
  flags: MarkFlag[];
  /** Per question and option: darkness 0–1. */
  darkness: number[][];
}

export type SheetFailure = { ok: false; reason: "noMarkers" | "orientation" };

export function toGray(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
): GrayImage {
  const data = new Uint8Array(width * height);
  for (let i = 0, j = 0; i < data.length; i++, j += 4) {
    data[i] = ((rgba[j] ?? 0) * 77 + (rgba[j + 1] ?? 0) * 150 + (rgba[j + 2] ?? 0) * 29) >> 8;
  }
  return { width, height, data };
}

// ----------------------------------------------------------------- finding the markers

interface Blob {
  area: number;
  cx: number;
  cy: number;
  /** Largest distance from the centroid to a pixel of the blob, squared. */
  r2: number;
  bboxArea: number;
}

/** Dark pixels: clearly darker than the mean of a large window around them. */
function darkMask(img: GrayImage): Uint8Array {
  const { width: w, height: h, data } = img;
  const integral = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += data[y * w + x] ?? 0;
      integral[(y + 1) * (w + 1) + x + 1] = (integral[y * (w + 1) + x + 1] ?? 0) + row;
    }
  }
  const half = Math.max(8, Math.round(Math.max(w, h) / 16));
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - half);
    const y1 = Math.min(h, y + half + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - half);
      const x1 = Math.min(w, x + half + 1);
      const sum =
        (integral[y1 * (w + 1) + x1] ?? 0) -
        (integral[y0 * (w + 1) + x1] ?? 0) -
        (integral[y1 * (w + 1) + x0] ?? 0) +
        (integral[y0 * (w + 1) + x0] ?? 0);
      const mean = sum / ((x1 - x0) * (y1 - y0));
      const v = data[y * w + x] ?? 255;
      mask[y * w + x] = v < mean * 0.7 && v < 160 ? 1 : 0;
    }
  }
  return mask;
}

function findBlobs(mask: Uint8Array, w: number, h: number, minArea: number): Blob[] {
  const labels = new Int32Array(w * h);
  const stack = new Int32Array(w * h);
  const blobs: Blob[] = [];
  const pixels: number[] = [];
  let next = 0;

  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || labels[start]) continue;
    next++;
    let top = 0;
    stack[top++] = start;
    labels[start] = next;
    pixels.length = 0;
    let sx = 0;
    let sy = 0;
    let minX = w;
    let maxX = 0;
    let minY = h;
    let maxY = 0;
    while (top > 0) {
      const p = stack[--top] as number;
      pixels.push(p);
      const x = p % w;
      const y = (p - x) / w;
      sx += x;
      sy += y;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (x > 0 && mask[p - 1] && !labels[p - 1]) {
        labels[p - 1] = next;
        stack[top++] = p - 1;
      }
      if (x < w - 1 && mask[p + 1] && !labels[p + 1]) {
        labels[p + 1] = next;
        stack[top++] = p + 1;
      }
      if (y > 0 && mask[p - w] && !labels[p - w]) {
        labels[p - w] = next;
        stack[top++] = p - w;
      }
      if (y < h - 1 && mask[p + w] && !labels[p + w]) {
        labels[p + w] = next;
        stack[top++] = p + w;
      }
    }
    const area = pixels.length;
    if (area < minArea) continue;
    const cx = sx / area;
    const cy = sy / area;
    let r2 = 0;
    for (const p of pixels) {
      const x = p % w;
      const y = (p - x) / w;
      const d = (x - cx) ** 2 + (y - cy) ** 2;
      if (d > r2) r2 = d;
    }
    blobs.push({ area, cx, cy, r2, bboxArea: (maxX - minX + 1) * (maxY - minY + 1) });
  }
  return blobs;
}

/** Solid, roughly square blobs: area ÷ (max radius)² is 2 for a square and π for a disc. */
function isSquare(b: Blob): boolean {
  const ratio = b.area / Math.max(1, b.r2);
  return ratio > 1.55 && ratio < 2.5 && b.area / b.bboxArea > 0.45;
}

function quadArea(p: Point[]): number {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i] as Point;
    const b = p[(i + 1) % p.length] as Point;
    s += a.x * b.y - b.x * a.y;
  }
  return Math.abs(s) / 2;
}

/** Orders four points top-left, top-right, bottom-right, bottom-left as seen in the image. */
function orderCorners(points: Point[]): Point[] {
  const cx = points.reduce((a, p) => a + p.x, 0) / 4;
  const cy = points.reduce((a, p) => a + p.y, 0) / 4;
  const sorted = [...points].sort(
    (a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx),
  );
  let first = 0;
  sorted.forEach((p, i) => {
    const q = sorted[first] as Point;
    if (p.x + p.y < q.x + q.y) first = i;
  });
  return [...sorted.slice(first), ...sorted.slice(0, first)];
}

function* combinations<T>(items: T[], k: number, start = 0, picked: T[] = []): Generator<T[]> {
  if (picked.length === k) {
    yield picked;
    return;
  }
  for (let i = start; i < items.length; i++)
    yield* combinations(items, k, i + 1, [...picked, items[i] as T]);
}

/** The four corner markers, or null when they cannot be found. */
export function findMarkers(img: GrayImage): Point[] | null {
  const short = Math.min(img.width, img.height);
  const minArea = Math.max(12, (short * 0.008) ** 2);
  const squares = findBlobs(darkMask(img), img.width, img.height, minArea)
    .filter(isSquare)
    .sort((a, b) => b.area - a.area)
    .slice(0, 12);

  const imageArea = img.width * img.height;
  for (const anchor of squares) {
    const similar = squares.filter(
      (b) => b.area >= anchor.area * 0.55 && b.area <= anchor.area * 1.8,
    );
    if (similar.length < 4) continue;
    let best: Point[] | null = null;
    let bestArea = 0;
    for (const four of combinations(similar.slice(0, 8), 4)) {
      const corners = orderCorners(four.map((b) => ({ x: b.cx, y: b.cy })));
      const area = quadArea(corners);
      if (area > bestArea) {
        bestArea = area;
        best = corners;
      }
    }
    // The markers span most of the page, so they enclose a good part of the photo.
    if (best && bestArea > imageArea * 0.12) return best;
  }
  return null;
}

// ----------------------------------------------------------------- sampling

function grayAt(img: GrayImage, x: number, y: number): number {
  const { width: w, height: h, data } = img;
  if (x < 0 || y < 0 || x > w - 1 || y > h - 1) return 255;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.min(w - 1, x0 + 1);
  const y1 = Math.min(h - 1, y0 + 1);
  const fx = x - x0;
  const fy = y - y0;
  const a = data[y0 * w + x0] ?? 255;
  const b = data[y0 * w + x1] ?? 255;
  const c = data[y1 * w + x0] ?? 255;
  const d = data[y1 * w + x1] ?? 255;
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
}

function meanInDisk(img: GrayImage, h: Homography, cx: number, cy: number, r: number): number {
  let sum = 0;
  let n = 0;
  for (const rr of [0, 0.35, 0.7, 1]) {
    const count = rr === 0 ? 1 : Math.round(8 * rr) + 4;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const p = applyHomography(h, { x: cx + Math.cos(a) * r * rr, y: cy + Math.sin(a) * r * rr });
      sum += grayAt(img, p.x, p.y);
      n++;
    }
  }
  return sum / n;
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 255;
}

/** Brightness of the paper on a ring around a point; only between `from` and `to` (radians). */
function paperAround(
  img: GrayImage,
  h: Homography,
  cx: number,
  cy: number,
  r: number,
  arcs: [number, number][] = [[0, Math.PI * 2]],
): number {
  const values: number[] = [];
  for (const [from, to] of arcs) {
    for (let i = 0; i < 8; i++) {
      const a = from + ((i + 0.5) / 8) * (to - from);
      const p = applyHomography(h, { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
      values.push(grayAt(img, p.x, p.y));
    }
  }
  return median(values);
}

const darknessOf = (inner: number, paper: number) =>
  Math.max(0, Math.min(1, 1 - inner / Math.max(1, paper)));

function bubbleDarkness(img: GrayImage, h: Homography, c: Point, diameter: number, ring: number) {
  const inner = meanInDisk(img, h, c.x, c.y, (diameter / 2) * 0.62);
  return darknessOf(inner, paperAround(img, h, c.x, c.y, ring));
}

// ----------------------------------------------------------------- reading

const PAGE_CORNERS: Point[] = [
  MARKERS.topLeft,
  MARKERS.topRight,
  MARKERS.bottomRight,
  MARKERS.bottomLeft,
];
const ABOVE_BELOW: [number, number][] = [
  [Math.PI * 0.3, Math.PI * 0.7],
  [Math.PI * 1.3, Math.PI * 1.7],
];

/** The homography for the sheet's true orientation, found from the orientation mark. */
function orient(img: GrayImage, corners: Point[]): Homography | null {
  let best: { h: Homography; d: number } | null = null;
  for (let k = 0; k < 4; k++) {
    const rotated = [0, 1, 2, 3].map((i) => corners[(i + k) % 4] as Point);
    const h = homographyFrom(PAGE_CORNERS, rotated);
    if (!h) continue;
    const { x, y, size } = ORIENTATION_MARK;
    const inner = meanInDisk(img, h, x, y, size * 0.3);
    const d = darknessOf(inner, paperAround(img, h, x, y + size * 1.2, size * 0.4));
    if (!best || d > best.d) best = { h, d };
  }
  return best && best.d > 0.4 ? best.h : null;
}

export interface ReadOptions {
  questionCount: number;
  optionCount: 4 | 5;
}

/** Reads one photographed or scanned answer sheet. */
export function readSheet(
  img: GrayImage,
  { questionCount, optionCount }: ReadOptions,
): SheetReading | SheetFailure {
  const corners = findMarkers(img);
  if (!corners) return { ok: false, reason: "noMarkers" };
  const h = orient(img, corners);
  if (!h) return { ok: false, reason: "orientation" };
  const imageCorners = PAGE_CORNERS.map((p) => applyHomography(h, p));

  const bits = Array.from({ length: CODE_BOXES }, (_, i) => {
    const c = codeBoxCenter(i);
    const inner = meanInDisk(img, h, c.x, c.y, CODE.size * 0.3);
    const paper = paperAround(img, h, c.x, c.y, CODE.size * 0.95, ABOVE_BELOW);
    return darknessOf(inner, paper) >= BOX_THRESHOLD ? 1 : 0;
  });
  const code = decodeSheetCode(bits);

  let absen: number | null = null;
  if (code.kind === "blank") {
    const digits = ([0, 1] as const).map((column) => {
      const d = Array.from({ length: 10 }, (_, digit) =>
        bubbleDarkness(img, h, absenBubbleCenter(column, digit), ABSEN.diameter, 2.5),
      );
      const marked = d.flatMap((v, digit) => (v >= MARK_THRESHOLD ? [digit] : []));
      return marked.length === 1 ? (marked[0] as number) : null;
    });
    const [tens, ones] = digits;
    if (tens != null && ones != null && tens * 10 + ones > 0) absen = tens * 10 + ones;
  }

  const answers: string[] = [];
  const flags: MarkFlag[] = [];
  const darkness: number[][] = [];
  for (let q = 1; q <= questionCount; q++) {
    const d = Array.from({ length: optionCount }, (_, o) =>
      bubbleDarkness(img, h, bubbleCenter(q, o), ANSWERS.diameter, 3.2),
    );
    darkness.push(d.map((v) => Math.round(v * 1000) / 1000));
    const marked = d.flatMap((v, o) => (v >= MARK_THRESHOLD ? [o] : []));
    const faint = d.some((v) => v >= FAINT_THRESHOLD && v < MARK_THRESHOLD);
    answers.push(marked.map((o) => OPTION_LETTERS[o]).join(""));
    flags.push(marked.length > 1 ? "multiple" : faint ? "faint" : "ok");
  }

  return { ok: true, corners: imageCorners, homography: h, code, absen, answers, flags, darkness };
}

/** The sheet straightened to `pxPerMm` pixels per millimetre, for showing to the teacher. */
export function straighten(img: GrayImage, h: Homography, pxPerMm: number): GrayImage {
  const width = Math.round(PAGE.width * pxPerMm);
  const height = Math.round(PAGE.height * pxPerMm);
  const data = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = applyHomography(h, { x: (x + 0.5) / pxPerMm, y: (y + 0.5) / pxPerMm });
      data[y * width + x] = grayAt(img, p.x, p.y);
    }
  }
  return { width, height, data };
}
