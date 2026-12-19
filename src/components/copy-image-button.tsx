import { Check, Copy } from "lucide-react";
import { type ReactNode, type RefObject, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { copyElementAsImage } from "@/lib/copy-image";

type State = "idle" | "copied" | "saved" | "error";

/**
 * Copies a piece of UI to the clipboard as a PNG. Give either `target`, an element already on
 * screen, or `render`, which is drawn off screen just for the picture (e.g. a fully expanded
 * card).
 */
export function CopyImageButton({
  target,
  render,
  fileName,
  width = 520,
}: {
  target?: RefObject<HTMLElement | null>;
  render?: () => ReactNode;
  fileName: string;
  /** Width in CSS pixels of the off-screen render. */
  width?: number;
}) {
  const { t } = useTranslation();
  const [state, setState] = useState<State>("idle");

  const onClick = async () => {
    let cleanup = () => {};
    try {
      let element = target?.current ?? null;
      if (render) {
        const host = document.createElement("div");
        host.style.cssText = `position:fixed;left:-10000px;top:0;width:${width}px;pointer-events:none`;
        document.body.appendChild(host);
        const root = createRoot(host);
        flushSync(() =>
          root.render(<div className="bg-background p-4 text-foreground">{render()}</div>),
        );
        cleanup = () => {
          root.unmount();
          host.remove();
        };
        element = host.firstElementChild as HTMLElement | null;
      }
      if (!element) return;
      const outcome = await copyElementAsImage(element, fileName);
      setState(outcome === "cancelled" ? "idle" : outcome);
    } catch {
      setState("error");
    } finally {
      cleanup();
    }
    setTimeout(() => setState("idle"), 2000);
  };

  const label =
    state === "copied"
      ? t("common.copied")
      : state === "saved"
        ? t("common.savedImage")
        : state === "error"
          ? t("common.copyFailed")
          : t("common.copyImage");

  return (
    <Button variant="ghost" size="sm" onClick={onClick} title={t("common.copyImageHint")}>
      {state === "copied" || state === "saved" ? <Check /> : <Copy />}
      <span className="max-sm:sr-only">{label}</span>
    </Button>
  );
}
