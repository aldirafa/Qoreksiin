import { toBlob } from "html-to-image";
import { FILE_TYPES, saveFile } from "@/lib/save-file";

/**
 * Renders an element as a PNG and puts it on the clipboard, ready to paste into a chat or a
 * document. Where the clipboard cannot take images, the PNG is saved as a file instead.
 * Resolves to what happened.
 */
export async function copyElementAsImage(
  element: HTMLElement,
  fallbackFileName: string,
): Promise<"copied" | "saved" | "cancelled"> {
  const background = getComputedStyle(document.body).backgroundColor || "#ffffff";
  const blob = await toBlob(element, {
    cacheBust: true,
    pixelRatio: 2,
    backgroundColor: background,
  });
  if (!blob) throw new Error("Could not render the image.");

  if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      return "copied";
    } catch {
      // Some webviews refuse image writes: fall through to saving the file.
    }
  }

  return (await saveFile(blob, fallbackFileName, FILE_TYPES.png)) ? "saved" : "cancelled";
}
