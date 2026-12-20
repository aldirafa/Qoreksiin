import { Library, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { CollapsibleSection } from "@/components/collapsible-section";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatRanges } from "@/features/exams/document";
import type { ExamDocument } from "@/types/exam";
import type { ExamObjectives } from "@/types/objectives";
import { bankTitle, filledObjectives } from "./bank";
import { ObjectiveListEditor, useSavedBanks } from "./banks-page";
import {
  addObjectives,
  assignQuestions,
  emptyObjectives,
  parseRanges,
  questionsOf,
  removeObjective,
  unassignedQuestions,
} from "./objectives";

/** Question numbers of one objective, typed as ranges ("1-5, 9"). Applied on Enter or blur. */
function RangeInput({
  numbers,
  max,
  label,
  onApply,
}: {
  numbers: number[];
  max: number;
  label: string;
  onApply: (numbers: number[]) => void;
}) {
  const { t } = useTranslation();
  const shown = formatRanges(numbers);
  const [text, setText] = useState(shown);
  // Follow changes made in the per-question grid, unless the text already means the same.
  useEffect(() => {
    setText((current) =>
      (parseRanges(current, max) ?? []).join() === numbers.join() ? current : shown,
    );
  }, [shown, numbers, max]);

  const parsed = parseRanges(text, max);
  const apply = () => {
    if (parsed) onApply(parsed);
    else setText(shown);
  };
  return (
    <Input
      className="h-11 w-full sm:w-40 sm:shrink-0"
      value={text}
      placeholder={t("objectives.questionsPlaceholder")}
      aria-label={label}
      aria-invalid={parsed === null}
      onChange={(e) => setText(e.target.value)}
      onBlur={apply}
      onKeyDown={(e) => e.key === "Enter" && apply()}
    />
  );
}

/** Learning objectives of an exam and which questions measure each. Optional. */
export function ObjectivesCard({
  doc,
  onChange,
}: {
  doc: ExamDocument;
  onChange: (doc: ExamDocument) => void;
}) {
  const { t } = useTranslation();
  const banks = useSavedBanks();
  const [bankId, setBankId] = useState("");
  const count = doc.answerKey.length;
  const objectives = doc.objectives ?? emptyObjectives(count);
  const set = (next: ExamObjectives) => onChange({ ...doc, objectives: next });
  const unassigned = unassignedQuestions(objectives);
  const description =
    objectives.list.length === 0
      ? t("objectives.descriptionEmpty")
      : t("objectives.summary", {
          count: objectives.list.length,
          assigned: count - unassigned.length,
          questions: count,
        });

  const applyBank = () => {
    const bank = banks.find((b) => b.id === bankId);
    if (bank) set(addObjectives(objectives, filledObjectives(bank.objectives)));
  };

  return (
    <CollapsibleSection
      title={t("objectives.title")}
      description={description}
      defaultOpen={objectives.list.length > 0}
    >
      <div className="flex flex-col gap-5 pb-4">
        <p className="text-muted-foreground text-sm">{t("objectives.intro")}</p>

        {banks.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/50 p-3">
            <Select value={bankId} onValueChange={setBankId}>
              <SelectTrigger
                className="h-11 min-w-56 flex-1 bg-background"
                aria-label={t("objectives.chooseBank")}
              >
                <SelectValue placeholder={t("objectives.chooseBank")} />
              </SelectTrigger>
              <SelectContent>
                {banks.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {bankTitle(b, t("banks.untitled"))} ·{" "}
                    {t("banks.objectiveCount", { count: filledObjectives(b.objectives).length })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button className="h-11" disabled={!bankId} onClick={applyBank}>
              <Library />
              {t("objectives.useBank")}
            </Button>
          </div>
        ) : (
          <p className="rounded-lg bg-muted/50 p-3 text-muted-foreground text-sm">
            {t("objectives.noBanks")}
          </p>
        )}

        <ObjectiveListEditor
          list={objectives.list}
          onChange={(list) => set({ ...objectives, list })}
          onRemove={(o) => set(removeObjective(objectives, o.id))}
          extra={(o) => (
            <RangeInput
              numbers={questionsOf(objectives, o.id)}
              max={count}
              label={t("objectives.questionsOf", { code: o.code })}
              onApply={(numbers) => set(assignQuestions(objectives, o.id, numbers))}
            />
          )}
        />

        {objectives.list.length > 0 && count > 0 && (
          <div className="flex flex-col gap-2">
            <p className="font-medium text-sm">{t("objectives.perQuestion")}</p>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-2">
              {objectives.byQuestion.map((id, i) => {
                const q = i + 1;
                return (
                  <label key={q} className="flex items-center gap-2 rounded-md border px-2 py-1">
                    <span className="w-6 text-right text-muted-foreground text-sm tabular-nums">
                      {q}
                    </span>
                    <select
                      className="h-9 min-w-0 flex-1 rounded-md bg-transparent text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30"
                      value={objectives.list.some((o) => o.id === id) ? id : ""}
                      aria-label={t("objectives.questionCell", { question: q })}
                      onChange={(e) =>
                        set({
                          ...objectives,
                          byQuestion: objectives.byQuestion.map((x, j) =>
                            j === i ? e.target.value : x,
                          ),
                        })
                      }
                    >
                      <option value="">–</option>
                      {objectives.list.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.code || "?"}
                        </option>
                      ))}
                    </select>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {objectives.list.length > 0 && unassigned.length > 0 && (
          <Alert>
            <TriangleAlert />
            <AlertDescription>
              {t("objectives.unassigned", {
                count: unassigned.length,
                questions: formatRanges(unassigned),
              })}
            </AlertDescription>
          </Alert>
        )}
      </div>
    </CollapsibleSection>
  );
}
