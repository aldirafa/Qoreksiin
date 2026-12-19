import { FileSpreadsheet, LoaderCircle, TriangleAlert } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { type DragEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import type { Exam } from "@/types/exam";
import { ImportError, parseWorkbook } from "./workbook";

/** Drop zone that reads an answer workbook (.xlsx) and hands back the exam. */
export function UploadDropzone({ onLoaded }: { onLoaded: (exam: Exam, fileName: string) => void }) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async (file: File) => {
    setLoading(true);
    setError(null);
    try {
      onLoaded(await parseWorkbook(file), file.name);
    } catch (e) {
      setError(
        e instanceof ImportError
          ? t(`import.errors.${e.code}`, e.params)
          : t("import.errors.unreadable"),
      );
    } finally {
      setLoading(false);
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) void load(file);
  };

  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        disabled={loading}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "flex min-h-56 flex-col items-center justify-center gap-4 rounded-xl border-2 border-dashed px-8 py-10 text-center outline-none transition-colors",
          "focus-visible:ring-[3px] focus-visible:ring-ring/50",
          dragging
            ? "border-primary bg-primary/10"
            : "border-border hover:border-primary/60 hover:bg-primary/5",
          loading && "pointer-events-none opacity-70",
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void load(file);
            e.target.value = "";
          }}
        />
        <span className="flex size-14 items-center justify-center rounded-full bg-brand-gradient text-white shadow-md">
          {loading ? (
            <LoaderCircle className="size-7 animate-spin" aria-hidden />
          ) : (
            <FileSpreadsheet className="size-7" aria-hidden />
          )}
        </span>
        <span className="flex flex-col gap-1">
          <span className="font-semibold text-base">
            {loading ? t("import.reading") : t("import.dropTitle")}
          </span>
          <span className="text-muted-foreground text-sm">{t("import.dropHint")}</span>
        </span>
      </button>

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <Alert variant="destructive">
              <TriangleAlert />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
