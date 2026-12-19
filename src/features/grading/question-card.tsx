import { ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { CopyImageButton } from "@/components/copy-image-button";
import { LetterBadge } from "@/components/letter-badge";
import { cn } from "@/lib/utils";
import type { QuestionSummary } from "@/types/exam";

function Header({ q, total }: { q: QuestionSummary; total: number }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="font-semibold">{t("results.questionShort", { n: q.questionNumber })}</span>
      <LetterBadge letter={q.key} correct />
      <span className="text-muted-foreground text-sm">
        {t("hardest.correctOf", { correct: q.correctCount, total, percent: q.correctPercent })}
      </span>
    </div>
  );
}

function OptionBar({ count, total, correct }: { count: number; total: number; correct: boolean }) {
  return (
    <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
      <div
        className={cn("h-full rounded-full", correct ? "bg-emerald-500" : "bg-primary/70")}
        style={{ width: `${total > 0 ? (count / total) * 100 : 0}%` }}
      />
    </div>
  );
}

/** The fully expanded card, as drawn for "copy as image". */
function QuestionSnapshot({ q, total }: { q: QuestionSummary; total: number }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <Header q={q} total={total} />
      {q.options.map((o) => (
        <div key={o.option} className="flex flex-col gap-1.5">
          <div className="flex items-center gap-3">
            <LetterBadge letter={o.option} correct={o.option === q.key} />
            <OptionBar count={o.count} total={total} correct={o.option === q.key} />
            <span className="w-24 text-right text-sm">
              {t("hardest.students", { count: o.count })}
            </span>
          </div>
          <p className="pl-10 text-muted-foreground text-xs">{o.students.join(", ")}</p>
        </div>
      ))}
      {q.blankCount > 0 && (
        <p className="text-muted-foreground text-sm">
          {t("hardest.blank", { count: q.blankCount })}
        </p>
      )}
    </div>
  );
}

/** One question: how many got it right and who chose each option. */
export function QuestionCard({ q, total }: { q: QuestionSummary; total: number }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-background p-4">
      <div className="flex items-center justify-between gap-2">
        <Header q={q} total={total} />
        <CopyImageButton
          fileName={`${t("results.questionShort", { n: q.questionNumber })}.png`}
          render={() => <QuestionSnapshot q={q} total={total} />}
        />
      </div>

      <div className="flex flex-col gap-1">
        {q.options.map((o) => {
          const isOpen = open === o.option;
          return (
            <div key={o.option}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : o.option)}
                className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-left hover:bg-accent"
              >
                <LetterBadge letter={o.option} correct={o.option === q.key} />
                <OptionBar count={o.count} total={total} correct={o.option === q.key} />
                <span className="w-24 text-right text-sm">
                  {t("hardest.students", { count: o.count })}
                </span>
                <ChevronDown
                  className={cn(
                    "size-4 text-muted-foreground transition-transform",
                    isOpen && "rotate-180",
                  )}
                  aria-hidden
                />
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.ul
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden pl-12 text-muted-foreground text-sm"
                  >
                    {o.students.map((s, i) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: two students may share a name.
                      <li key={`${s}-${i}`} className="py-0.5">
                        {s}
                      </li>
                    ))}
                  </motion.ul>
                )}
              </AnimatePresence>
            </div>
          );
        })}
        {q.blankCount > 0 && (
          <p className="px-2 pt-1 text-muted-foreground text-sm">
            {t("hardest.blank", { count: q.blankCount })}
          </p>
        )}
      </div>
    </div>
  );
}
