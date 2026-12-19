import { ChevronDown, CircleAlert, Plus, Trash2, TriangleAlert, Users } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { NumberField } from "@/components/number-field";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { RosterChecklist, useSavedRosters } from "@/features/classes/classes-page";
import { addRosterStudents } from "@/features/classes/roster";
import { ObjectivesCard } from "@/features/objectives/objectives-card";
import { cn } from "@/lib/utils";
import type { AnswerSheet, ExamDocument } from "@/types/exam";
import { AnswerGrid, AnswerStringInput } from "./answer-inputs";
import {
  type ExamIssue,
  emptySheet,
  formatRanges,
  isBlocking,
  isEmptySheet,
  MAX_QUESTIONS,
  questionsLostBy,
  resizeQuestions,
  setAnswerKey,
} from "./document";

/** Issue messages shown before "and N more". */
const ISSUES_SHOWN = 6;

export function useIssueText() {
  const { t } = useTranslation();
  return (issue: ExamIssue): string => {
    switch (issue.code) {
      case "keyMissing":
        return t("exams.issues.keyMissing", { questions: formatRanges(issue.questions) });
      default: {
        const { code, ...params } = issue;
        return t(`exams.issues.${code}`, params);
      }
    }
  };
}

function IssueList({ issues }: { issues: ExamIssue[] }) {
  const { t } = useTranslation();
  const text = useIssueText();
  const blocking = issues.filter(isBlocking);
  const warnings = issues.filter((i) => !isBlocking(i));

  return (
    <div className="flex flex-col gap-3">
      {blocking.length > 0 && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertTitle>{t("exams.blockingTitle")}</AlertTitle>
          <AlertDescription>
            <ul className="list-disc pl-4">
              {blocking.map((issue) => (
                <li key={text(issue)}>{text(issue)}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
      {warnings.length > 0 && (
        <Alert className="border-amber-500/50 text-amber-800 dark:text-amber-300 [&>svg]:text-amber-600 dark:[&>svg]:text-amber-400">
          <TriangleAlert />
          <AlertTitle>{t("exams.warningsTitle", { count: warnings.length })}</AlertTitle>
          <AlertDescription className="text-amber-800/90 dark:text-amber-300/90">
            <ul className="list-disc pl-4">
              {warnings.slice(0, ISSUES_SHOWN).map((issue) => (
                <li key={text(issue)}>{text(issue)}</li>
              ))}
            </ul>
            {warnings.length > ISSUES_SHOWN && (
              <p>{t("exams.moreIssues", { count: warnings.length - ISSUES_SHOWN })}</p>
            )}
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}

function InfoCard({ doc, onChange }: { doc: ExamDocument; onChange: (doc: ExamDocument) => void }) {
  const { t } = useTranslation();
  const [count, setCount] = useState(doc.answerKey.length);
  const lost = useMemo(() => questionsLostBy(doc, count), [doc, count]);
  const changed = count !== doc.answerKey.length;
  const id = useId();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("exams.infoTitle")}</CardTitle>
        <CardDescription>{t("exams.infoDescription")}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <label htmlFor={`${id}-title`} className="font-medium text-sm">
            {t("exams.examTitle")}
          </label>
          <Input
            id={`${id}-title`}
            className="h-11"
            value={doc.title}
            placeholder={t("exams.untitled")}
            onChange={(e) => onChange({ ...doc, title: e.target.value })}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-subject`} className="font-medium text-sm">
            {t("exams.subject")}
          </label>
          <Input
            id={`${id}-subject`}
            className="h-11"
            value={doc.subject}
            placeholder={t("exams.subjectPlaceholder")}
            onChange={(e) => onChange({ ...doc, subject: e.target.value })}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-date`} className="font-medium text-sm">
            {t("exams.date")}
          </label>
          <Input
            id={`${id}-date`}
            type="date"
            className="h-11"
            value={doc.date}
            onChange={(e) => onChange({ ...doc, date: e.target.value })}
          />
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <label htmlFor={`${id}-count`} className="font-medium text-sm">
            {t("exams.questionCount")}
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <NumberField
              id={`${id}-count`}
              className="h-11 w-24"
              inputMode="numeric"
              value={count}
              min={1}
              max={MAX_QUESTIONS}
              onValueChange={(n) => setCount(Math.trunc(n))}
            />
            {changed && (
              <Button
                variant={lost.length > 0 ? "destructive" : "default"}
                className="h-11"
                onClick={() => onChange(resizeQuestions(doc, count))}
              >
                {lost.length > 0
                  ? t("exams.applyCountLosing", { questions: formatRanges(lost) })
                  : t("exams.applyCount", { count })}
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function KeyCard({ doc, onChange }: { doc: ExamDocument; onChange: (doc: ExamDocument) => void }) {
  const { t } = useTranslation();
  const filled = doc.answerKey.filter(Boolean).length;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("grading.answerKey")}</CardTitle>
        <CardDescription>{t("exams.keyDescription")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <AnswerStringInput
            answers={doc.answerKey}
            aria-label={t("exams.keyString")}
            placeholder="ABCDA…"
            onChange={(key) => onChange(setAnswerKey(doc, key))}
          />
          <span className="shrink-0 text-muted-foreground text-sm tabular-nums">
            {filled}/{doc.answerKey.length}
          </span>
        </div>
        <AnswerGrid
          answers={doc.answerKey}
          label={(q) => t("exams.keyCell", { question: q })}
          highlight={(_, v) => (v === "" ? "missing" : null)}
          onChange={(key) => onChange(setAnswerKey(doc, key))}
        />
      </CardContent>
    </Card>
  );
}

function StudentRow({
  sheet,
  row,
  messages,
  expanded,
  onToggle,
  onChange,
  onRemove,
  onEnter,
  nameRef,
}: {
  sheet: AnswerSheet;
  row: number;
  messages: string[];
  expanded: boolean;
  onToggle: () => void;
  onChange: (sheet: AnswerSheet) => void;
  onRemove: () => void;
  onEnter: () => void;
  nameRef: (el: HTMLInputElement | null) => void;
}) {
  const { t } = useTranslation();
  const filled = sheet.answers.filter(Boolean).length;
  const who = sheet.name.trim() || t("exams.unnamed", { row });

  return (
    <li
      className={cn(
        "flex flex-col gap-2 rounded-lg border p-2",
        messages.length > 0 && "border-amber-500/60 bg-amber-500/5",
      )}
    >
      <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
        <span className="w-7 shrink-0 text-right text-muted-foreground text-sm tabular-nums">
          {row}
        </span>
        <Input
          ref={nameRef}
          className="h-11 min-w-36 flex-[2]"
          value={sheet.name}
          placeholder={t("template.name")}
          aria-label={t("exams.studentName", { row })}
          onChange={(e) => onChange({ ...sheet, name: e.target.value })}
        />
        <Input
          className="h-11 w-24 shrink-0"
          value={sheet.className}
          placeholder={t("template.className")}
          aria-label={t("exams.studentClass", { row })}
          onChange={(e) => onChange({ ...sheet, className: e.target.value })}
        />
        <AnswerStringInput
          className="min-w-48 flex-[3]"
          answers={sheet.answers}
          aria-label={t("exams.studentAnswers", { name: who })}
          invalid={sheet.answers.some((a) => a.length > 0 && !/^[A-E]$/.test(a))}
          onChange={(answers) => onChange({ ...sheet, answers })}
          onEnter={onEnter}
        />
        <span className="w-14 shrink-0 text-center text-muted-foreground text-xs tabular-nums">
          {filled}/{sheet.answers.length}
        </span>
        <Button
          variant="ghost"
          size="icon"
          className="size-11 shrink-0"
          aria-expanded={expanded}
          aria-label={t("exams.toggleGrid", { name: who })}
          title={t("exams.toggleGrid", { name: who })}
          onClick={onToggle}
        >
          <ChevronDown className={cn("transition-transform", !expanded && "-rotate-90")} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-11 shrink-0 text-muted-foreground hover:text-destructive"
          aria-label={t("exams.removeStudent", { name: who })}
          title={t("exams.removeStudent", { name: who })}
          onClick={onRemove}
        >
          <Trash2 />
        </Button>
      </div>
      {messages.length > 0 && (
        <ul className="pl-9 text-amber-800 text-sm dark:text-amber-300">
          {messages.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-1 pt-1 pb-2 sm:pl-9">
              <AnswerGrid
                answers={sheet.answers}
                label={(q) => t("exams.answerCell", { name: who, question: q })}
                onChange={(answers) => onChange({ ...sheet, answers })}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

function StudentsCard({
  doc,
  issues,
  onChange,
}: {
  doc: ExamDocument;
  issues: ExamIssue[];
  onChange: (doc: ExamDocument) => void;
}) {
  const { t } = useTranslation();
  const text = useIssueText();
  const [expanded, setExpanded] = useState<string | null>(null);
  const nameRefs = useRef(new Map<string, HTMLInputElement>());
  const [focusId, setFocusId] = useState<string | null>(null);
  const count = doc.answerKey.length;

  useEffect(() => {
    if (!focusId) return;
    nameRefs.current.get(focusId)?.focus();
    setFocusId(null);
  }, [focusId]);

  const messagesBySheet = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const issue of issues) {
      if (!("sheetId" in issue)) continue;
      map.set(issue.sheetId, [...(map.get(issue.sheetId) ?? []), text(issue)]);
    }
    return map;
  }, [issues, text]);

  const setSheets = (sheets: AnswerSheet[]) => onChange({ ...doc, sheets });

  const addStudent = (after?: AnswerSheet) => {
    const sheet = { ...emptySheet(count), className: after?.className ?? "" };
    setSheets([...doc.sheets, sheet]);
    setFocusId(sheet.id);
  };

  const next = (i: number) => {
    const following = doc.sheets[i + 1];
    if (following) setFocusId(following.id);
    else addStudent(doc.sheets[i]);
  };

  const filled = doc.sheets.filter((s) => !isEmptySheet(s)).length;
  const rosters = useSavedRosters();
  const [picking, setPicking] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [addedNote, setAddedNote] = useState<number | null>(null);

  const addFromClasses = () => {
    const result = addRosterStudents(
      doc,
      rosters.filter((r) => chosen.includes(r.id)),
    );
    onChange(result.doc);
    setAddedNote(result.added);
    setPicking(false);
    setChosen([]);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("exams.studentsTitle", { count: filled })}</CardTitle>
        <CardDescription>{t("exams.studentsDescription")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {doc.sheets.length > 0 && (
          <ol className="flex flex-col gap-2">
            {doc.sheets.map((sheet, i) => (
              <StudentRow
                key={sheet.id}
                sheet={sheet}
                row={i + 1}
                messages={messagesBySheet.get(sheet.id) ?? []}
                expanded={expanded === sheet.id}
                onToggle={() => setExpanded((e) => (e === sheet.id ? null : sheet.id))}
                onChange={(s) => setSheets(doc.sheets.map((x) => (x.id === s.id ? s : x)))}
                onRemove={() => setSheets(doc.sheets.filter((x) => x.id !== sheet.id))}
                onEnter={() => next(i)}
                nameRef={(el) => {
                  if (el) nameRefs.current.set(sheet.id, el);
                  else nameRefs.current.delete(sheet.id);
                }}
              />
            ))}
          </ol>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="lg"
            className="h-11"
            onClick={() => addStudent(doc.sheets.at(-1))}
            disabled={count === 0}
          >
            <Plus />
            {t("exams.addStudent")}
          </Button>
          {rosters.length > 0 && (
            <Button
              variant="outline"
              size="lg"
              className="h-11"
              aria-expanded={picking}
              onClick={() => {
                setPicking((p) => !p);
                setAddedNote(null);
              }}
            >
              <Users />
              {t("classes.addFromClasses")}
            </Button>
          )}
        </div>
        {picking && (
          <div className="flex flex-col gap-2 rounded-lg bg-muted/50 p-4">
            <p className="text-sm">{t("classes.addFromClassesHint")}</p>
            <RosterChecklist rosters={rosters} chosen={chosen} onChange={setChosen} />
            <Button
              className="h-11 self-start"
              disabled={chosen.length === 0}
              onClick={addFromClasses}
            >
              {t("classes.addChosen")}
            </Button>
          </div>
        )}
        {addedNote !== null && (
          <p role="status" className="text-muted-foreground text-sm">
            {t("classes.addedStudents", { count: addedNote })}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

/** Edits an exam's details, answer key and students' answers. */
export function ExamEditor({
  doc,
  issues,
  onChange,
}: {
  doc: ExamDocument;
  issues: ExamIssue[];
  onChange: (doc: ExamDocument) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      {issues.length > 0 && <IssueList issues={issues} />}
      <InfoCard key={doc.answerKey.length} doc={doc} onChange={onChange} />
      <KeyCard doc={doc} onChange={onChange} />
      <ObjectivesCard doc={doc} onChange={onChange} />
      <StudentsCard doc={doc} issues={issues} onChange={onChange} />
    </div>
  );
}
