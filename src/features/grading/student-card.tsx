import { Check, ChevronDown, FileText, Minus, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { CopyImageButton } from "@/components/copy-image-button";
import { LetterBadge } from "@/components/letter-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useNumberFormat } from "@/lib/format";
import { FILE_TYPES, saveFile } from "@/lib/save-file";
import { cn } from "@/lib/utils";
import type { ScoringRules, StudentResult } from "@/types/exam";
import { PassBadge } from "./pass-badge";
import { useStudentReportLabels } from "./report-labels";

const STATUS_STYLE = {
  correct: {
    icon: Check,
    row: "bg-emerald-500/10",
    text: "text-emerald-700 dark:text-emerald-400",
  },
  wrong: { icon: X, row: "bg-red-500/10", text: "text-red-700 dark:text-red-400" },
  blank: { icon: Minus, row: "bg-muted", text: "text-muted-foreground" },
} as const;

function Summary({ result }: { result: StudentResult }) {
  const { t } = useTranslation();
  const fmt = useNumberFormat();
  const tiles = [
    [t("results.correct"), fmt(result.correct)],
    [t("results.wrong"), fmt(result.wrong)],
    [t("results.blank"), fmt(result.blank)],
    [t("results.score"), `${fmt(result.score)}/${fmt(result.maxScore)}`],
    [t("results.mark"), fmt(result.mark)],
  ] as const;
  return (
    <div className="grid grid-cols-5 gap-2">
      {tiles.map(([label, value]) => (
        <div key={label} className="rounded-lg border bg-background px-2 py-2 text-center">
          <p className="text-muted-foreground text-xs">{label}</p>
          <p className="font-semibold tabular-nums">{value}</p>
        </div>
      ))}
    </div>
  );
}

function Breakdown({ result }: { result: StudentResult }) {
  const { t } = useTranslation();
  const fmt = useNumberFormat();
  // Points are worth showing only when they differ from plain 1-for-correct marking.
  const showPoints = result.answers.some((a) => a.points !== (a.status === "correct" ? 1 : 0));
  return (
    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
      {result.answers.map((a) => {
        const style = STATUS_STYLE[a.status];
        const Icon = style.icon;
        return (
          <div
            key={a.questionNumber}
            className={cn("flex items-center gap-3 rounded-lg px-3 py-1.5", style.row)}
          >
            <span className="w-10 text-muted-foreground text-xs">
              {t("results.questionShort", { n: a.questionNumber })}
            </span>
            <LetterBadge letter={a.answer} />
            <span className="text-muted-foreground text-xs">→</span>
            <LetterBadge letter={a.key} />
            {showPoints && (
              <span className={cn("ml-auto text-xs tabular-nums", style.text)}>
                {a.points > 0 ? `+${fmt(a.points)}` : fmt(a.points)}
              </span>
            )}
            <Icon
              className={cn(!showPoints && "ml-auto", "size-4", style.text)}
              aria-label={t(`results.status.${a.status}`)}
            />
          </div>
        );
      })}
    </div>
  );
}

function Snapshot({ result }: { result: StudentResult }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <p className="flex flex-wrap items-center gap-x-2 font-semibold text-lg">
        {result.name}
        {result.className && (
          <span className="font-normal text-muted-foreground"> · {result.className}</span>
        )}
        <PassBadge passed={result.passed} />
      </p>
      <Summary result={result} />
      <Breakdown result={result} />
    </div>
  );
}

/** One student's marks with a collapsible per-question breakdown. */
export function StudentCard({
  result,
  questionCount,
  rules,
}: {
  result: StudentResult;
  questionCount: number;
  rules: ScoringRules;
}) {
  const { t } = useTranslation();
  const labels = useStudentReportLabels(rules);
  const fmt = useNumberFormat();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const downloadDocx = async () => {
    setSaving(true);
    try {
      const { studentReportDocx } = await import("@/features/reports/student-report");
      await saveFile(
        await studentReportDocx(result, labels),
        `${result.name}.docx`,
        FILE_TYPES.docx,
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-xl border bg-background">
      <div className="flex items-center gap-1 px-2 py-1.5">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="flex min-h-11 flex-1 items-center gap-3 rounded-md px-2 text-left hover:bg-accent"
        >
          <span className="font-medium">{result.name}</span>
          {result.className && <Badge variant="secondary">{result.className}</Badge>}
          <PassBadge passed={result.passed} />
          <span className="ml-auto text-muted-foreground text-sm tabular-nums">
            {t("results.cardSummary", {
              correct: result.correct,
              total: questionCount,
              mark: fmt(result.mark),
            })}
          </span>
          <ChevronDown
            className={cn(
              "size-4 text-muted-foreground transition-transform",
              open && "rotate-180",
            )}
            aria-hidden
          />
        </button>
        <CopyImageButton
          fileName={`${result.name}.png`}
          render={() => <Snapshot result={result} />}
          width={560}
        />
        <Button
          variant="ghost"
          size="sm"
          onClick={downloadDocx}
          disabled={saving}
          title={t("results.downloadDocx")}
        >
          <FileText />
          <span className="max-sm:sr-only">Word</span>
        </Button>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="flex flex-col gap-3 border-t px-4 py-4">
              <Summary result={result} />
              <Breakdown result={result} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
