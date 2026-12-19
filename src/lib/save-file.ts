import { inDesktop } from "@/lib/tauri";

export interface FileType {
  /** Label shown in the save dialog, e.g. "Excel". */
  name: string;
  /** Extensions without the dot. */
  extensions: string[];
}

export const FILE_TYPES = {
  xlsx: { name: "Excel", extensions: ["xlsx"] },
  docx: { name: "Word", extensions: ["docx"] },
  pdf: { name: "PDF", extensions: ["pdf"] },
  zip: { name: "ZIP", extensions: ["zip"] },
  png: { name: "PNG", extensions: ["png"] },
  exam: { name: "Qoreksiin", extensions: ["qoreksiin"] },
} satisfies Record<string, FileType>;

/** Replaces characters that are not allowed in file names. */
export function safeFileName(name: string): string {
  return name.replace(/[/\\:*?"<>|]+/g, "_").trim() || "file";
}

/**
 * Saves bytes to a file the user picks. In the desktop app a native save dialog is shown;
 * in a browser the file goes to the downloads folder. Resolves false when the user cancels.
 */
export async function saveFile(
  data: Uint8Array | Blob,
  defaultName: string,
  type: FileType,
): Promise<boolean> {
  const fileName = safeFileName(defaultName);

  if (inDesktop()) {
    const [{ save }, { writeFile }] = await Promise.all([
      import("@tauri-apps/plugin-dialog"),
      import("@tauri-apps/plugin-fs"),
    ]);
    const path = await save({ defaultPath: fileName, filters: [type] });
    if (!path) return false;
    const bytes = data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : data;
    await writeFile(path, bytes);
    return true;
  }

  const blob = data instanceof Blob ? data : new Blob([data as BlobPart]);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
