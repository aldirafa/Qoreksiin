import { FileArchive } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ItemAnalysisSection } from "@/features/analysis/item-analysis-section";
import { classNamesOf } from "@/features/exams/document";
import { useDateFormat } from "@/lib/format";
import { FILE_TYPES, saveFile } from "@/lib/save-file";
import type { Exam, ScoringRules } from "@/types/exam";
import { HardestQuestions } from "./hardest-questions";
import { useStudentReportLabels } from "./report-labels";
import { ResultStatsCard } from "./result-stats-card";
import { ResultsTable } from "./results-table";
import { type RulesIssue, validateRules } from "./rules";
import { RulesPanel } from "./rules-panel";
import { checkExam, sortResults } from "./scoring";
import { StudentResults } from "./student-results";

const ALL_CLASSES = "__all__";

/** Marks, statistics and reports of a checked exam. */
export function ResultsView({
  exam,
  info,
  rules,
  draft,
  onRulesChange,
}: {
  exam: Exam;
  /** Exam details, used in reports and file names. */
  info: { title: string; subject: string; date: string };
  /** Last valid rules, used for the results. */
  rules: ScoringRules;
  /** Rules as the teacher is editing them; may be invalid while they type. */
  draft: ScoringRules;
  onRulesChange: (draft: ScoringRules) => void;
}) {
  const { t } = useTranslation();
  const [classFilter, setClassFilter] = useState(ALL_CLASSES);
  const [zipping, setZipping] = useState(false);
  const labels = useStudentReportLabels(rules);
  const formatDate = useDateFormat();
  const title = info.title.trim() || t("exams.untitled");

  const classes = useMemo(() => classNamesOf(exam.sheets), [exam]);
  const filter = classes.includes(classFilter) ? classFilter : ALL_CLASSES;

  const shown = useMemo<Exam>(
    () =>
      filter === ALL_CLASSES
        ? exam
        : { ...exam, sheets: exam.sheets.filter((s) => s.className === filter) },
    [exam, filter],
  );
  const results = useMemo(() => sortResults(checkExam(shown, rules)), [shown, rules]);
  const issues: RulesIssue[] = useMemo(() => validateRules(draft, exam), [draft, exam]);

  const downloadAll = async () => {
    setZipping(true);
    try {
      const base = info.title.trim() || t("grading.zipName");
      const name = filter === ALL_CLASSES ? base : `${base} ${filter}`;
      const { studentReportsZip } = await import("@/features/reports/student-report");
      await saveFile(await studentReportsZip(results, labels), `${name}.zip`, FILE_TYPES.zip);
    } finally {
      setZipping(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        {classes.length > 1 && (
          <div className="flex flex-col gap-1.5">
            <span className="font-medium text-sm">{t("grading.classFilter")}</span>
            <Select value={filter} onValueChange={setClassFilter}>
              <SelectTrigger className="h-11 w-48" aria-label={t("grading.classFilter")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_CLASSES}>{t("grading.allClasses")}</SelectItem>
                {classes.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <Button size="lg" className="h-11" onClick={downloadAll} disabled={zipping}>
          <FileArchive />
          {zipping ? t("grading.zipping") : t("grading.downloadAll")}
        </Button>
      </div>

      <RulesPanel
        rules={draft}
        questionCount={exam.answerKey.length}
        issues={issues}
        onChange={onRulesChange}
      />
      <ResultStatsCard results={results} rules={rules} />
      <ResultsTable results={results} rules={rules} />
      <HardestQuestions key={filter} exam={shown} />
      <ItemAnalysisSection
        key={`analysis-${filter}`}
        exam={shown}
        optionCount={rules.optionCount}
        meta={{
          title,
          subject: info.subject,
          date: info.date && formatDate(info.date),
          className: filter === ALL_CLASSES ? null : filter,
        }}
      />
      <StudentResults results={results} questionCount={exam.answerKey.length} rules={rules} />
    </div>
  );
}
