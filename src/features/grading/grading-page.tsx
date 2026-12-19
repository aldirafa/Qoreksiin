import { ClipboardList, FileArchive, RotateCcw, School, Users } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { LetterBadge } from "@/components/letter-badge";
import { StatTile } from "@/components/stat-tile";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TemplateDownload } from "@/features/import/template-download";
import { UploadDropzone } from "@/features/import/upload-dropzone";
import { FILE_TYPES, saveFile } from "@/lib/save-file";
import type { Exam, ScoringRules } from "@/types/exam";
import { HardestQuestions } from "./hardest-questions";
import { useStudentReportLabels } from "./report-labels";
import { ResultStatsCard } from "./result-stats-card";
import { ResultsTable } from "./results-table";
import { initialRules, saveLastRules, validateRules } from "./rules";
import { RulesPanel } from "./rules-panel";
import { checkExam, sortResults } from "./scoring";
import { StudentResults } from "./student-results";

const ALL_CLASSES = "__all__";

function StartCard({ onLoaded }: { onLoaded: (exam: Exam, fileName: string) => void }) {
  const { t } = useTranslation();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{t("grading.startTitle")}</CardTitle>
        <CardDescription>{t("grading.startDescription")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <UploadDropzone onLoaded={onLoaded} />
        <div className="flex flex-col gap-3 rounded-lg bg-muted/50 p-4">
          <p className="text-sm">{t("template.hint")}</p>
          <TemplateDownload />
        </div>
      </CardContent>
    </Card>
  );
}

interface Loaded {
  exam: Exam;
  fileName: string;
  /** Rules as the teacher is editing them; may be invalid while they type. */
  draft: ScoringRules;
  /** Last valid rules, used for the results. */
  rules: ScoringRules;
}

export function GradingPage() {
  const { t } = useTranslation();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [classFilter, setClassFilter] = useState(ALL_CLASSES);
  const [zipping, setZipping] = useState(false);
  const labels = useStudentReportLabels(loaded?.rules ?? null);
  const fullExam = loaded?.exam;
  const draft = loaded?.draft;

  const classes = useMemo(
    () =>
      [...new Set(fullExam?.sheets.map((s) => s.className).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, "id", { numeric: true }),
      ),
    [fullExam],
  );

  const exam = useMemo<Exam | null>(() => {
    if (!fullExam) return null;
    if (classFilter === ALL_CLASSES) return fullExam;
    return { ...fullExam, sheets: fullExam.sheets.filter((s) => s.className === classFilter) };
  }, [fullExam, classFilter]);

  const issues = useMemo(
    () => (draft && fullExam ? validateRules(draft, fullExam) : []),
    [draft, fullExam],
  );

  const rules = loaded?.rules;
  const results = useMemo(
    () => (exam && rules ? sortResults(checkExam(exam, rules)) : []),
    [exam, rules],
  );

  const load = (e: Exam, fileName: string) => {
    const r = initialRules(e);
    setLoaded({ exam: e, fileName, draft: r, rules: r });
    setClassFilter(ALL_CLASSES);
  };

  const changeRules = (draft: ScoringRules) => {
    if (!loaded) return;
    const valid = validateRules(draft, loaded.exam).length === 0;
    if (valid) saveLastRules(draft);
    setLoaded({ ...loaded, draft, rules: valid ? draft : loaded.rules });
  };

  const downloadAll = async () => {
    setZipping(true);
    try {
      const name =
        classFilter === ALL_CLASSES
          ? t("grading.zipName")
          : `${t("grading.zipName")} ${classFilter}`;
      const { studentReportsZip } = await import("@/features/reports/student-report");
      await saveFile(await studentReportsZip(results, labels), `${name}.zip`, FILE_TYPES.zip);
    } finally {
      setZipping(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="font-semibold text-2xl tracking-tight">{t("grading.title")}</h2>
        <p className="text-muted-foreground">{t("grading.subtitle")}</p>
      </div>

      <AnimatePresence mode="wait">
        {!loaded || !exam ? (
          <motion.div
            key="start"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <StartCard onLoaded={load} />
          </motion.div>
        ) : (
          <motion.div
            key="result"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex flex-col gap-4"
          >
            <Card>
              <CardHeader>
                <CardTitle className="truncate">{loaded.fileName}</CardTitle>
                <CardDescription>{t("grading.loaded")}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-6">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <StatTile
                    icon={ClipboardList}
                    label={t("grading.questions")}
                    value={exam.answerKey.length}
                  />
                  <StatTile icon={Users} label={t("grading.students")} value={exam.sheets.length} />
                  {classes.length > 0 && (
                    <StatTile icon={School} label={t("grading.classes")} value={classes.length} />
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  <p className="font-medium text-sm">{t("grading.answerKey")}</p>
                  <div className="flex flex-wrap gap-2">
                    {exam.answerKey.map((k, i) => (
                      <span
                        // biome-ignore lint/suspicious/noArrayIndexKey: the position is the question number.
                        key={i}
                        className="flex items-center gap-1 rounded-lg border px-1.5 py-1"
                      >
                        <span className="w-5 text-right text-muted-foreground text-xs tabular-nums">
                          {i + 1}
                        </span>
                        <LetterBadge letter={k} />
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-end gap-3">
                  {classes.length > 1 && (
                    <div className="flex flex-col gap-1.5">
                      <span className="font-medium text-sm">{t("grading.classFilter")}</span>
                      <Select value={classFilter} onValueChange={setClassFilter}>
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
                  <Button
                    size="lg"
                    variant="outline"
                    className="h-11"
                    onClick={() => setLoaded(null)}
                  >
                    <RotateCcw />
                    {t("grading.another")}
                  </Button>
                </div>
              </CardContent>
            </Card>

            <RulesPanel
              rules={loaded.draft}
              questionCount={loaded.exam.answerKey.length}
              issues={issues}
              onChange={changeRules}
            />
            <ResultStatsCard results={results} rules={loaded.rules} />
            <ResultsTable results={results} rules={loaded.rules} />
            <HardestQuestions key={classFilter} exam={exam} />
            <StudentResults
              results={results}
              questionCount={exam.answerKey.length}
              rules={loaded.rules}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
