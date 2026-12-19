import { FileArchive, FileSpreadsheet, FileText, FileType2 } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { SegmentedControl } from "@/components/segmented-control";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Translate } from "@/features/analysis/analysis-report";
import { classNamesOf } from "@/features/exams/document";
import { useStudentReportLabels } from "@/features/grading/report-labels";
import { useRulesSummary } from "@/features/grading/rules-summary";
import { FILE_TYPES, type FileType, saveFile } from "@/lib/save-file";
import type { ScoringRules, StudentResult } from "@/types/exam";
import {
  buildRecapReport,
  loadRecapOptions,
  type RankScope,
  type RecapMeta,
  type RecapOptions,
  type SheetLayout,
  saveRecapOptions,
} from "./recap";

type Job = "recap-xlsx" | "recap-docx" | "recap-pdf" | "students-docx" | "students-pdf" | "zip";

function useReportNumber() {
  const { i18n } = useTranslation();
  return (value: number, decimals = 2) => {
    const rounded = Number(value.toFixed(decimals));
    return new Intl.NumberFormat(i18n.language, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(rounded === 0 ? 0 : rounded);
  };
}

function Row({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <p className="font-medium">{title}</p>
        <p className="text-muted-foreground text-sm">{hint}</p>
      </div>
      {children}
    </div>
  );
}

/** Downloads of the shown results: the recap of marks and the students' reports. */
export function ExportPanel({
  results,
  rules,
  meta,
}: {
  results: StudentResult[];
  rules: ScoringRules;
  meta: Omit<RecapMeta, "rulesNote">;
}) {
  const { t } = useTranslation();
  const tr: Translate = (key, options) => String(t(key, options as never));
  const number = useReportNumber();
  const labels = useStudentReportLabels(rules);
  const rulesNote = useRulesSummary(rules);
  const [options, setOptions] = useState<RecapOptions>(loadRecapOptions);
  const [busy, setBusy] = useState<Job | null>(null);
  const multipleClasses = classNamesOf(results.map((r) => ({ ...r, answers: [] }))).length > 1;

  const change = (next: Partial<RecapOptions>) => {
    const merged = { ...options, ...next };
    setOptions(merged);
    saveRecapOptions(merged);
  };

  const fileBase = (kind: string) => [kind, meta.title, meta.className].filter(Boolean).join(" ");

  const run = async (job: Job, make: () => Promise<[Uint8Array | Blob, string, FileType]>) => {
    setBusy(job);
    try {
      const [data, name, type] = await make();
      await saveFile(data, name, type);
    } finally {
      setBusy(null);
    }
  };

  const recap = (format: "xlsx" | "docx" | "pdf") =>
    run(`recap-${format}`, async () => {
      const report = buildRecapReport(
        results,
        rules,
        { ...meta, rulesNote },
        options,
        format === "xlsx",
        tr,
        number,
      );
      const name = `${fileBase(t("export.recapFile"))}.${format}`;
      if (format === "xlsx") {
        const { reportToXlsx } = await import("@/features/reports/render-xlsx");
        return [await reportToXlsx(report), name, FILE_TYPES.xlsx];
      }
      if (format === "docx") {
        const { reportToDocx } = await import("@/features/reports/render-docx");
        return [await reportToDocx(report), name, FILE_TYPES.docx];
      }
      const { reportToPdf } = await import("@/features/reports/render-pdf");
      return [await reportToPdf(report), name, FILE_TYPES.pdf];
    });

  const students = (format: "docx" | "pdf") =>
    run(`students-${format}`, async () => {
      const title = fileBase(t("export.studentsFile"));
      if (format === "docx") {
        const { studentsReportDocx } = await import("@/features/reports/student-report");
        return [await studentsReportDocx(results, labels, title), `${title}.docx`, FILE_TYPES.docx];
      }
      const { studentsReportPdf } = await import("@/features/reports/student-report-pdf");
      return [await studentsReportPdf(results, labels, title), `${title}.pdf`, FILE_TYPES.pdf];
    });

  const zip = () =>
    run("zip", async () => {
      const { studentReportsZip } = await import("@/features/reports/student-report");
      return [
        await studentReportsZip(results, labels),
        `${fileBase(t("grading.zipName"))}.zip`,
        FILE_TYPES.zip,
      ];
    });

  const label = (job: Job, text: string) => (busy === job ? t("analysis.preparing") : text);
  const disabled = busy !== null || results.length === 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("export.title")}</CardTitle>
        <CardDescription>
          {meta.className
            ? t("export.descriptionClass", { name: meta.className })
            : t("export.description")}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <Row title={t("export.recapTitle")} hint={t("export.recapHint")}>
          <div className="flex flex-wrap gap-x-6 gap-y-3">
            <div className="flex flex-col gap-1.5">
              <span className="font-medium text-sm">{t("export.rankLabel")}</span>
              <SegmentedControl<RankScope>
                label={t("export.rankLabel")}
                value={options.rank}
                onChange={(rank) => change({ rank })}
                options={[
                  { value: "none", label: t("export.rank.none") },
                  { value: "class", label: t("export.rank.class") },
                  { value: "all", label: t("export.rank.all") },
                ]}
              />
            </div>
            {multipleClasses && (
              <div className="flex flex-col gap-1.5">
                <span className="font-medium text-sm">{t("export.layoutLabel")}</span>
                <SegmentedControl<SheetLayout>
                  label={t("export.layoutLabel")}
                  value={options.layout}
                  onChange={(layout) => change({ layout })}
                  options={[
                    { value: "perClass", label: t("export.layout.perClass") },
                    { value: "single", label: t("export.layout.single") },
                  ]}
                />
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button className="h-11" disabled={disabled} onClick={() => recap("xlsx")}>
              <FileSpreadsheet />
              {label("recap-xlsx", t("export.recapXlsx"))}
            </Button>
            <Button
              variant="outline"
              className="h-11"
              disabled={disabled}
              onClick={() => recap("docx")}
            >
              <FileText />
              {label("recap-docx", t("export.recapDocx"))}
            </Button>
            <Button
              variant="outline"
              className="h-11"
              disabled={disabled}
              onClick={() => recap("pdf")}
            >
              <FileType2 />
              {label("recap-pdf", t("export.recapPdf"))}
            </Button>
          </div>
        </Row>

        <Row title={t("export.studentsTitle")} hint={t("export.studentsHint")}>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              className="h-11"
              disabled={disabled}
              onClick={() => students("docx")}
            >
              <FileText />
              {label("students-docx", t("export.studentsDocx"))}
            </Button>
            <Button
              variant="outline"
              className="h-11"
              disabled={disabled}
              onClick={() => students("pdf")}
            >
              <FileType2 />
              {label("students-pdf", t("export.studentsPdf"))}
            </Button>
            <Button variant="outline" className="h-11" disabled={disabled} onClick={zip}>
              <FileArchive />
              {label("zip", t("grading.downloadAll"))}
            </Button>
          </div>
        </Row>
      </CardContent>
    </Card>
  );
}
