import type { GrayImage, SheetFailure, SheetReading } from "./omr";

/** Sent to the OMR worker: one page as RGBA pixels. */
export interface ScanRequest {
  id: number;
  width: number;
  height: number;
  rgba: ArrayBuffer;
  questionCount: number;
  optionCount: 4 | 5;
}

export interface ScanResponse {
  id: number;
  reading: SheetReading | SheetFailure;
  /** The page straightened, for showing; null when it could not be read. */
  preview: GrayImage | null;
  error?: string;
}
