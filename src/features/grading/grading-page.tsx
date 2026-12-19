import { FileUp, Keyboard, TriangleAlert } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { NumberField } from "@/components/number-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RosterChecklist, useSavedRosters } from "@/features/classes/classes-page";
import { sheetsFromRosters } from "@/features/classes/roster";
import {
  createDocument,
  documentIssues,
  emptySheet,
  MAX_QUESTIONS,
} from "@/features/exams/document";
import { ExamFileError, readExamFile, serializeExam } from "@/features/exams/exam-file";
import { ExamWorkspace, type WorkspaceTab } from "@/features/exams/exam-workspace";
import { SavedExams } from "@/features/exams/saved-exams";
import { examStore } from "@/features/exams/store";
import { TemplateDownload } from "@/features/import/template-download";
import { UploadDropzone } from "@/features/import/upload-dropzone";
import type { ImportedExam } from "@/features/import/workbook";
import { FILE_TYPES, saveFile } from "@/lib/save-file";
import type { ExamDocument, ExamSummary } from "@/types/exam";
import type { ClassRoster } from "@/types/roster";

function StartCard({
  onImported,
  onManual,
  onOpenFile,
  fileError,
}: {
  onImported: (exam: ImportedExam, fileName: string) => void;
  onManual: (questionCount: number, rosters: ClassRoster[]) => void;
  onOpenFile: (file: File) => void;
  fileError: string | null;
}) {
  const { t } = useTranslation();
  const [count, setCount] = useState(20);
  const rosters = useSavedRosters();
  const [chosen, setChosen] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const countId = useId();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{t("grading.startTitle")}</CardTitle>
        <CardDescription>{t("grading.startDescription")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <UploadDropzone onLoaded={onImported} />
        <div className="flex flex-col gap-3 rounded-lg bg-muted/50 p-4">
          <p className="text-sm">{t("template.hint")}</p>
          <TemplateDownload />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-3 rounded-lg border p-4">
            <div className="flex flex-col gap-1">
              <p className="font-medium">{t("exams.manualTitle")}</p>
              <p className="text-muted-foreground text-sm">{t("exams.manualHint")}</p>
            </div>
            {rosters.length > 0 && (
              <fieldset className="flex flex-col gap-1">
                <legend className="mb-1 font-medium text-sm">{t("classes.fillFrom")}</legend>
                <RosterChecklist rosters={rosters} chosen={chosen} onChange={setChosen} />
              </fieldset>
            )}
            <div className="mt-auto flex flex-wrap items-end gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor={countId} className="font-medium text-sm">
                  {t("exams.questionCount")}
                </label>
                <NumberField
                  id={countId}
                  className="h-11 w-24"
                  inputMode="numeric"
                  value={count}
                  min={1}
                  max={MAX_QUESTIONS}
                  onValueChange={(n) => setCount(Math.trunc(n))}
                />
              </div>
              <Button
                size="lg"
                className="h-11"
                onClick={() =>
                  onManual(
                    count,
                    rosters.filter((r) => chosen.includes(r.id)),
                  )
                }
              >
                <Keyboard />
                {t("exams.manualStart")}
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-3 rounded-lg border p-4">
            <div className="flex flex-col gap-1">
              <p className="font-medium">{t("exams.openFileTitle")}</p>
              <p className="text-muted-foreground text-sm">{t("exams.openFileHint")}</p>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".qoreksiin,application/json"
              className="sr-only"
              tabIndex={-1}
              aria-label={t("exams.openFile")}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onOpenFile(file);
                e.target.value = "";
              }}
            />
            <Button
              size="lg"
              variant="outline"
              className="mt-auto h-11 self-start"
              onClick={() => fileRef.current?.click()}
            >
              <FileUp />
              {t("exams.openFile")}
            </Button>
            {fileError && (
              <Alert variant="destructive">
                <TriangleAlert />
                <AlertDescription>{fileError}</AlertDescription>
              </Alert>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

interface Open {
  doc: ExamDocument;
  tab: WorkspaceTab;
}

/** Results open straight away when the exam is ready; otherwise the answers, to fix them. */
const firstTab = (doc: ExamDocument): WorkspaceTab =>
  documentIssues(doc).length === 0 ? "results" : "answers";

export function GradingPage() {
  const { t } = useTranslation();
  const [open, setOpen] = useState<Open | null>(null);
  const [saved, setSaved] = useState<ExamSummary[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setSaved(await examStore().list());
    } catch {
      setSaved([]);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const start = async (doc: ExamDocument, tab: WorkspaceTab = firstTab(doc)) => {
    setFileError(null);
    await examStore().save(doc);
    setOpen({ doc, tab });
  };

  const onImported = (exam: ImportedExam, fileName: string) =>
    void start(createDocument({ title: fileName.replace(/\.xlsx$/i, ""), ...exam }));

  const onManual = (questionCount: number, rosters: ClassRoster[]) => {
    const doc = createDocument({ title: "", questionCount });
    const fromClasses = sheetsFromRosters(rosters, questionCount);
    const sheets = fromClasses.length > 0 ? fromClasses : [emptySheet(questionCount)];
    void start({ ...doc, sheets }, "answers");
  };

  const onOpenFile = async (file: File) => {
    try {
      await start(await readExamFile(file));
    } catch (e) {
      setFileError(t(`exams.fileErrors.${e instanceof ExamFileError ? e.code : "notExamFile"}`));
    }
  };

  const openSaved = async (id: string) => {
    const doc = await examStore().get(id);
    if (doc) setOpen({ doc, tab: firstTab(doc) });
  };

  const exportSaved = async (id: string) => {
    const doc = await examStore().get(id);
    if (!doc) return;
    const name = `${doc.title.trim() || t("exams.untitled")}.qoreksiin`;
    await saveFile(new TextEncoder().encode(serializeExam(doc)), name, FILE_TYPES.exam);
  };

  const removeSaved = async (id: string) => {
    await examStore().remove(id);
    await refresh();
  };

  const close = () => {
    setOpen(null);
    void refresh();
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="font-semibold text-2xl tracking-tight">{t("grading.title")}</h2>
        <p className="text-muted-foreground">{t("grading.subtitle")}</p>
      </div>

      <AnimatePresence mode="wait">
        {open ? (
          <motion.div
            key={open.doc.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <ExamWorkspace initial={open.doc} initialTab={open.tab} onClose={close} />
          </motion.div>
        ) : (
          <motion.div
            key="start"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex flex-col gap-4"
          >
            <StartCard
              onImported={onImported}
              onManual={onManual}
              onOpenFile={onOpenFile}
              fileError={fileError}
            />
            <SavedExams
              exams={saved}
              onOpen={openSaved}
              onExport={exportSaved}
              onRemove={removeSaved}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
