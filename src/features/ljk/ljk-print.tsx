import { FileDown, LoaderCircle, Printer, TriangleAlert } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { CheckboxField } from "@/components/checkbox-field";
import { NumberField } from "@/components/number-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { classNamesOf } from "@/features/exams/document";
import { useDateFormat } from "@/lib/format";
import { FILE_TYPES, safeFileName, saveFile } from "@/lib/save-file";
import type { ExamDocument } from "@/types/exam";
import { MAX_SHEET_QUESTIONS } from "./layout";
import { assignSheetCodes, namedSheets, sheetsToPrint } from "./sheets";

const ALL = "\u0000all";
/** Most blank sheets in one PDF. */
const MAX_BLANK = 300;

/** Makes the answer sheets (LJK) to print: named ones for the students, and blank ones. */
export function LjkPrintCard({
  doc,
  onChange,
}: {
  doc: ExamDocument;
  onChange: (doc: ExamDocument) => void;
}) {
  const { t } = useTranslation();
  const formatDate = useDateFormat();
  const blankId = useId();
  const classes = classNamesOf(doc.sheets);
  const [classFilter, setClassFilter] = useState(ALL);
  const named = namedSheets(doc).filter(
    (s) => classFilter === ALL || s.className.trim() === classFilter,
  );
  const [withNames, setWithNames] = useState(true);
  const [blank, setBlank] = useState(() => (namedSheets(doc).length > 0 ? 0 : 30));
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const questionCount = doc.answerKey.length;
  const tooMany = questionCount > MAX_SHEET_QUESTIONS;
  const namedCount = withNames ? named.length : 0;
  const total = namedCount + blank;

  const download = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const ids = withNames ? named.map((s) => s.id) : [];
      const next = ids.length > 0 ? assignSheetCodes(doc, ids) : doc;
      if (next !== doc) onChange(next);
      const { ljkPdf } = await import("./ljk-pdf");
      const blob = await ljkPdf({
        title: doc.title.trim() || t("exams.untitled"),
        details: [doc.subject, doc.date && formatDate(doc.date)].filter(Boolean).join(" · "),
        questionCount,
        optionCount: doc.rules.optionCount,
        sheets: sheetsToPrint(next, ids, blank),
        labels: {
          sheetTitle: t("ljk.pdf.sheetTitle"),
          name: t("ljk.pdf.name"),
          className: t("ljk.pdf.className"),
          absen: t("ljk.pdf.absen"),
          instructions: t("ljk.pdf.instructions"),
          footer: t("ljk.pdf.footer"),
        },
      });
      const title = safeFileName(doc.title.trim() || t("exams.untitled"));
      await saveFile(blob, `${t("ljk.fileName")} ${title}.pdf`, FILE_TYPES.pdf);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Printer className="size-5 text-primary" aria-hidden />
          {t("ljk.printTitle")}
        </CardTitle>
        <CardDescription>
          {t("ljk.printDescription", { count: questionCount, options: doc.rules.optionCount })}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {tooMany || questionCount === 0 ? (
          <Alert variant="destructive">
            <TriangleAlert />
            <AlertDescription>
              {tooMany
                ? t("ljk.tooManyQuestions", { max: MAX_SHEET_QUESTIONS })
                : t("ljk.noQuestions")}
            </AlertDescription>
          </Alert>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2 rounded-lg border p-4">
                <CheckboxField
                  label={t("ljk.namedSheets", { count: named.length })}
                  description={t("ljk.namedHint")}
                  checked={withNames}
                  disabled={named.length === 0}
                  onChange={(e) => setWithNames(e.target.checked)}
                />
                {classes.length > 1 && (
                  <Select value={classFilter} onValueChange={setClassFilter}>
                    <SelectTrigger className="h-11 w-48" aria-label={t("grading.classFilter")}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL}>{t("grading.allClasses")}</SelectItem>
                      {classes.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
              <div className="flex flex-col gap-2 rounded-lg border p-4">
                <label htmlFor={blankId} className="font-medium text-sm">
                  {t("ljk.blankSheets")}
                </label>
                <p className="text-muted-foreground text-sm">{t("ljk.blankHint")}</p>
                <NumberField
                  id={blankId}
                  className="h-11 w-24"
                  inputMode="numeric"
                  value={blank}
                  min={0}
                  max={MAX_BLANK}
                  onValueChange={(n) => setBlank(Math.max(0, Math.min(MAX_BLANK, Math.trunc(n))))}
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button size="lg" className="h-11" onClick={download} disabled={busy || total === 0}>
                {busy ? <LoaderCircle className="animate-spin" /> : <FileDown />}
                {t("ljk.download", { count: total })}
              </Button>
              <p className="text-muted-foreground text-sm">{t("ljk.printTip")}</p>
            </div>
            {failed && (
              <Alert variant="destructive">
                <TriangleAlert />
                <AlertDescription>{t("ljk.downloadFailed")}</AlertDescription>
              </Alert>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
