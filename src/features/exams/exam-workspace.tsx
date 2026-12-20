import { CircleAlert, ClipboardList, FileDown, School, Users, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { SegmentedControl } from "@/components/segmented-control";
import { StatTile } from "@/components/stat-tile";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ResultsView } from "@/features/grading/results-view";
import { saveLastRules, validateRules } from "@/features/grading/rules";
import { LjkPanel } from "@/features/ljk/ljk-panel";
import { useDateFormat } from "@/lib/format";
import { FILE_TYPES, saveFile } from "@/lib/save-file";
import type { ExamDocument, ScoringRules } from "@/types/exam";
import { classNamesOf, documentIssues, isBlocking, isEmptySheet, toGradableExam } from "./document";
import { ExamEditor, useIssueText } from "./exam-editor";
import { serializeExam } from "./exam-file";
import { examStore } from "./store";

export type WorkspaceTab = "answers" | "ljk" | "results";

/** How long edits wait before they are saved. */
const SAVE_DELAY_MS = 500;

type SaveState = "saved" | "saving" | "failed";

/** Saves the exam a moment after it stops changing, and right away when it is closed. */
function useAutosave(doc: ExamDocument) {
  const [state, setState] = useState<SaveState>("saved");
  const pending = useRef<ExamDocument | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const first = useRef(true);

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const next = pending.current;
    if (!next) return;
    pending.current = null;
    try {
      await examStore().save(next);
      setState((s) => (pending.current ? s : "saved"));
    } catch {
      setState("failed");
    }
  }, []);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    pending.current = { ...doc, updatedAt: new Date().toISOString() };
    setState("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), SAVE_DELAY_MS);
  }, [doc, flush]);

  useEffect(() => () => void flush(), [flush]);

  return { state, flush };
}

/** An open exam: its answers on one tab and its results on the other. Changes are saved. */
export function ExamWorkspace({
  initial,
  initialTab,
  onClose,
}: {
  initial: ExamDocument;
  initialTab: WorkspaceTab;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const issueText = useIssueText();
  const formatDate = useDateFormat();
  const [doc, setDoc] = useState(initial);
  const [rulesDraft, setRulesDraft] = useState(initial.rules);
  const [tab, setTab] = useState<WorkspaceTab>(initialTab);
  const [exporting, setExporting] = useState(false);
  const { state, flush } = useAutosave(doc);

  const issues = useMemo(() => documentIssues(doc), [doc]);
  const exam = useMemo(() => toGradableExam(doc, (row) => t("exams.unnamed", { row })), [doc, t]);
  const blocking = issues.filter(isBlocking);
  const classes = classNamesOf(doc.sheets);
  const students = doc.sheets.filter((s) => !isEmptySheet(s)).length;

  // Questions added or removed in the editor change the weights; keep the draft in step.
  const questionCount = doc.answerKey.length;
  useEffect(() => {
    setRulesDraft((d) =>
      d.questionWeights.length === questionCount
        ? d
        : { ...d, questionWeights: doc.rules.questionWeights },
    );
  }, [questionCount, doc.rules.questionWeights]);

  const changeDoc = (next: ExamDocument) => {
    setDoc(next);
    // The editor may switch the rules to five options; follow it in the draft.
    if (next.rules.optionCount !== rulesDraft.optionCount) {
      setRulesDraft({ ...rulesDraft, optionCount: next.rules.optionCount });
    }
  };

  const changeRules = (draft: ScoringRules) => {
    setRulesDraft(draft);
    if (validateRules(draft, doc).length === 0) {
      saveLastRules(draft);
      setDoc({ ...doc, rules: draft });
    }
  };

  const exportFile = async () => {
    setExporting(true);
    try {
      const name = `${doc.title.trim() || t("exams.untitled")}.qoreksiin`;
      await saveFile(new TextEncoder().encode(serializeExam(doc)), name, FILE_TYPES.exam);
    } finally {
      setExporting(false);
    }
  };

  const close = async () => {
    await flush();
    onClose();
  };

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1.5">
            <CardTitle className="truncate text-xl">
              {doc.title.trim() || t("exams.untitled")}
            </CardTitle>
            <CardDescription>
              {[doc.subject, doc.date && formatDate(doc.date)].filter(Boolean).join(" · ")}
              {(doc.subject || doc.date) && " · "}
              <span role="status">{t(`exams.saveState.${state}`)}</span>
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="h-11" onClick={exportFile} disabled={exporting}>
              <FileDown />
              {t("exams.exportFile")}
            </Button>
            <Button variant="outline" className="h-11" onClick={close}>
              <X />
              {t("exams.close")}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatTile icon={ClipboardList} label={t("grading.questions")} value={questionCount} />
            <StatTile icon={Users} label={t("grading.students")} value={students} />
            {classes.length > 0 && (
              <StatTile icon={School} label={t("grading.classes")} value={classes.length} />
            )}
          </div>
          <SegmentedControl
            label={t("exams.tabs.label")}
            value={tab}
            onChange={setTab}
            options={[
              { value: "answers", label: t("exams.tabs.answers") },
              { value: "ljk", label: t("exams.tabs.ljk") },
              { value: "results", label: t("exams.tabs.results") },
            ]}
          />
        </CardContent>
      </Card>

      {tab === "answers" ? (
        <ExamEditor doc={doc} issues={issues} onChange={changeDoc} />
      ) : tab === "ljk" ? null : exam ? (
        <ResultsView
          exam={exam}
          info={doc}
          rules={doc.rules}
          draft={rulesDraft}
          onRulesChange={changeRules}
          objectives={doc.objectives}
          onObjectivesChange={(objectives) => setDoc((d) => ({ ...d, objectives }))}
        />
      ) : (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertTitle>{t("exams.notReady")}</AlertTitle>
          <AlertDescription className="flex flex-col gap-3">
            <ul className="list-disc pl-4">
              {blocking.map((issue) => (
                <li key={issueText(issue)}>{issueText(issue)}</li>
              ))}
            </ul>
            <Button variant="outline" className="h-11 self-start" onClick={() => setTab("answers")}>
              {t("exams.goToAnswers")}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {/* Kept mounted so pages still being read are not lost when switching tabs. */}
      <div hidden={tab !== "ljk"}>
        <LjkPanel
          doc={doc}
          onChange={changeDoc}
          onSaved={() => setTab("answers")}
          active={tab === "ljk"}
        />
      </div>
    </div>
  );
}
