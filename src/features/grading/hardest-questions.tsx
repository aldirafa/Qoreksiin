import { useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { CollapsibleSection } from "@/components/collapsible-section";
import { Input } from "@/components/ui/input";
import type { Exam } from "@/types/exam";
import { QuestionCard } from "./question-card";
import { hardestQuestions, summarizeQuestions } from "./scoring";

export function HardestQuestions({ exam }: { exam: Exam }) {
  const { t } = useTranslation();
  const inputId = useId();
  const total = exam.answerKey.length;
  const [top, setTop] = useState(Math.min(5, total));
  const summaries = useMemo(() => summarizeQuestions(exam), [exam]);
  const shown = hardestQuestions(summaries, top);

  return (
    <CollapsibleSection title={t("hardest.title")} description={t("hardest.description")}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2 text-sm">
          <label htmlFor={inputId}>{t("hardest.show")}</label>
          <Input
            id={inputId}
            type="number"
            min={1}
            max={total}
            value={top}
            onChange={(e) => {
              const n = Number.parseInt(e.target.value, 10);
              if (Number.isInteger(n)) setTop(Math.max(1, Math.min(total, n)));
            }}
            className="h-10 w-20 text-center"
          />
          <span className="text-muted-foreground">{t("hardest.ofTotal", { total })}</span>
        </div>
        {shown.map((q) => (
          <QuestionCard key={q.questionNumber} q={q} total={exam.sheets.length} />
        ))}
      </div>
    </CollapsibleSection>
  );
}
