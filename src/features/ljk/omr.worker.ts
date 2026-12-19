/// <reference lib="webworker" />
import { readSheet, straighten, toGray } from "./omr";
import type { ScanRequest, ScanResponse } from "./scan-protocol";

/** Pixels per millimetre of the straightened preview shown to the teacher. */
const PREVIEW_PX_PER_MM = 3;

self.onmessage = (e: MessageEvent<ScanRequest>) => {
  const { id, width, height, rgba, questionCount, optionCount } = e.data;
  let response: ScanResponse;
  try {
    const gray = toGray(new Uint8ClampedArray(rgba), width, height);
    const reading = readSheet(gray, { questionCount, optionCount });
    const preview = reading.ok ? straighten(gray, reading.homography, PREVIEW_PX_PER_MM) : null;
    response = { id, reading, preview };
  } catch (error) {
    response = {
      id,
      reading: { ok: false, reason: "noMarkers" },
      preview: null,
      error: String(error),
    };
  }
  const transfer = response.preview ? [response.preview.data.buffer] : [];
  (self as unknown as Worker).postMessage(response, transfer as Transferable[]);
};
