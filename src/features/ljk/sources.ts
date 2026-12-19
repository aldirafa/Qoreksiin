import type { ScanRequest, ScanResponse } from "./scan-protocol";

/** One page to read, as pixels. */
export interface PageImage {
  /** File name, with the page number for a PDF. */
  label: string;
  width: number;
  height: number;
  rgba: ArrayBuffer;
}

/** Photos are scaled down to this many pixels on the long side: enough for 100 bubbles. */
const MAX_SIDE = 2000;
/** PDF pages are rendered this wide. */
const PDF_WIDTH = 1700;

function canvasPixels(
  draw: (ctx: CanvasRenderingContext2D) => void,
  width: number,
  height: number,
): ImageData {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("No 2D canvas");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  draw(ctx);
  return ctx.getImageData(0, 0, width, height);
}

function scaled(width: number, height: number, maxSide = MAX_SIDE) {
  const k = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.round(width * k), height: Math.round(height * k) };
}

/** Pixels of an image the teacher picked, honouring its EXIF orientation. */
export async function imageFilePage(file: File): Promise<PageImage> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const { width, height } = scaled(bitmap.width, bitmap.height);
    const data = canvasPixels((ctx) => ctx.drawImage(bitmap, 0, 0, width, height), width, height);
    return { label: file.name, width, height, rgba: data.data.buffer as ArrayBuffer };
  } finally {
    bitmap.close();
  }
}

/** A frame of a playing video (the webcam). */
export function videoFramePage(video: HTMLVideoElement, label: string): PageImage {
  const { width, height } = scaled(video.videoWidth, video.videoHeight);
  const data = canvasPixels((ctx) => ctx.drawImage(video, 0, 0, width, height), width, height);
  return { label, width, height, rgba: data.data.buffer as ArrayBuffer };
}

/** Every page of a scanned PDF, one at a time. pdf.js is loaded only when needed. */
export async function* pdfPages(file: File): AsyncGenerator<PageImage> {
  const [pdfjs, { default: workerUrl }] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const pdf = await task.promise;
  try {
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: PDF_WIDTH / Math.min(base.width, base.height) });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({ canvas, viewport, background: "#ffffff" }).promise;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new Error("No 2D canvas");
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
      page.cleanup();
      yield {
        label: `${file.name} · ${n}`,
        width: data.width,
        height: data.height,
        rgba: data.data.buffer as ArrayBuffer,
      };
    }
  } finally {
    await task.destroy();
  }
}

export function isPdf(file: File): boolean {
  return file.type === "application/pdf" || /\.pdf$/i.test(file.name);
}

/** Reads pages in a worker, one at a time so a big batch does not fill the memory. */
export class OmrReader {
  private worker: Worker | null = null;
  private next = 1;
  private waiting = new Map<number, (r: ScanResponse) => void>();

  private get w(): Worker {
    if (!this.worker) {
      this.worker = new Worker(new URL("./omr.worker.ts", import.meta.url), { type: "module" });
      this.worker.onmessage = (e: MessageEvent<ScanResponse>) => {
        this.waiting.get(e.data.id)?.(e.data);
        this.waiting.delete(e.data.id);
      };
    }
    return this.worker;
  }

  read(page: PageImage, questionCount: number, optionCount: 4 | 5): Promise<ScanResponse> {
    const id = this.next++;
    const request: ScanRequest = {
      id,
      width: page.width,
      height: page.height,
      rgba: page.rgba,
      questionCount,
      optionCount,
    };
    return new Promise((resolve) => {
      this.waiting.set(id, resolve);
      this.w.postMessage(request, [page.rgba]);
    });
  }

  dispose() {
    this.worker?.terminate();
    this.worker = null;
    this.waiting.clear();
  }
}

/** A grey image as a PNG data URL, for an <img>. */
export function grayToUrl(image: { width: number; height: number; data: Uint8Array }): string {
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const out = ctx.createImageData(image.width, image.height);
  for (let i = 0, j = 0; i < image.data.length; i++, j += 4) {
    const v = image.data[i] ?? 255;
    out.data[j] = v;
    out.data[j + 1] = v;
    out.data[j + 2] = v;
    out.data[j + 3] = 255;
  }
  ctx.putImageData(out, 0, 0);
  return canvas.toDataURL("image/jpeg", 0.8);
}

/** A photo prepared for an online AI: JPEG, at most `AI_MAX_SIDE` pixels on the long side. */
export interface Jpeg {
  base64: string;
  dataUrl: string;
}

/** Enough to read handwriting, small enough to upload quickly. */
const AI_MAX_SIDE = 1600;

function canvasJpeg(canvas: HTMLCanvasElement): Jpeg {
  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  return { dataUrl, base64: dataUrl.slice(dataUrl.indexOf(",") + 1) };
}

export async function imageFileJpeg(file: File): Promise<Jpeg> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const { width, height } = scaled(bitmap.width, bitmap.height, AI_MAX_SIDE);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("No 2D canvas");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    return canvasJpeg(canvas);
  } finally {
    bitmap.close();
  }
}

/** A rendered PDF page as JPEG, scaled down for the AI. */
export function pageJpeg(page: PageImage): Jpeg {
  const full = document.createElement("canvas");
  full.width = page.width;
  full.height = page.height;
  full
    .getContext("2d")
    ?.putImageData(new ImageData(new Uint8ClampedArray(page.rgba), page.width, page.height), 0, 0);
  const { width, height } = scaled(page.width, page.height, AI_MAX_SIDE);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")?.drawImage(full, 0, 0, width, height);
  return canvasJpeg(canvas);
}
