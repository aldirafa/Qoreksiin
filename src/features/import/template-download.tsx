import { Download } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_QUESTIONS } from "@/features/exams/document";
import { FILE_TYPES, saveFile } from "@/lib/save-file";
import { buildTemplate } from "./workbook";

/** Lets the teacher download an empty answer workbook for a chosen number of questions. */
export function TemplateDownload() {
  const { t } = useTranslation();
  const inputId = useId();
  const [count, setCount] = useState("20");
  const [busy, setBusy] = useState(false);

  const questions = Number.parseInt(count, 10);
  const valid = Number.isInteger(questions) && questions >= 1 && questions <= MAX_QUESTIONS;

  const download = async () => {
    setBusy(true);
    try {
      const bytes = await buildTemplate(questions, {
        name: t("template.name"),
        className: t("template.className"),
        key: t("template.key"),
        sheetName: t("template.sheetName"),
        exampleStudent: t("template.exampleStudent"),
        exampleClass: t("template.exampleClass"),
      });
      await saveFile(bytes, t("template.fileName", { count: questions }), FILE_TYPES.xlsx);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={inputId} className="font-medium text-sm">
          {t("template.questionCount")}
        </label>
        <Input
          id={inputId}
          type="number"
          min={1}
          max={MAX_QUESTIONS}
          value={count}
          aria-invalid={!valid}
          onChange={(e) => setCount(e.target.value)}
          className="h-11 w-28"
        />
      </div>
      <Button
        variant="outline"
        size="lg"
        className="h-11"
        disabled={!valid || busy}
        onClick={download}
      >
        <Download />
        {t("template.download")}
      </Button>
    </div>
  );
}
