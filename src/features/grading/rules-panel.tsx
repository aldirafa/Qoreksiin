import { Save, Trash2, TriangleAlert } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { CheckboxField } from "@/components/checkbox-field";
import { CollapsibleSection } from "@/components/collapsible-section";
import { NumberField } from "@/components/number-field";
import { SegmentedControl } from "@/components/segmented-control";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useNumberFormat } from "@/lib/format";
import type { ScoringRules } from "@/types/exam";
import {
  BUILT_IN_SYSTEMS,
  type CustomSystem,
  loadCustomSystems,
  type PointSystem,
  type RulesIssue,
  samePoints,
  saveCustomSystems,
  setWeights,
} from "./rules";
import { useRulesSummary } from "./rules-summary";

const CUSTOM = "__custom__";

function Field({
  label,
  htmlFor,
  children,
  hint,
}: {
  label: string;
  htmlFor?: string;
  children: ReactNode;
  hint?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="font-medium text-sm">
        {label}
      </label>
      {children}
      {hint && <p className="text-muted-foreground text-xs">{hint}</p>}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h3 className="font-semibold text-muted-foreground text-xs uppercase tracking-wider">
        {title}
      </h3>
      {children}
    </section>
  );
}

/** Teacher-facing editor for the scoring rules of the open exam. */
export function RulesPanel({
  rules,
  questionCount,
  issues,
  onChange,
}: {
  rules: ScoringRules;
  questionCount: number;
  issues: RulesIssue[];
  onChange: (rules: ScoringRules) => void;
}) {
  const { t } = useTranslation();
  const fmt = useNumberFormat();
  const ids = {
    correct: useId(),
    wrong: useId(),
    blank: useId(),
    min: useId(),
    max: useId(),
    kkm: useId(),
    name: useId(),
  };
  const [custom, setCustom] = useState<CustomSystem[]>(loadCustomSystems);
  const [newName, setNewName] = useState("");
  const [bulk, setBulk] = useState({ from: 1, to: questionCount, weight: 2 });

  const set = (patch: Partial<ScoringRules>) => onChange({ ...rules, ...patch });
  const applySystem = (s: PointSystem) =>
    set({
      correctPoints: s.correctPoints,
      wrongPoints: s.wrongPoints,
      blankPoints: s.blankPoints,
      guessCorrection: s.guessCorrection,
    });

  const selected =
    BUILT_IN_SYSTEMS.find((s) => samePoints(s, rules))?.id ??
    custom.find((s) => samePoints(s, rules))?.id ??
    CUSTOM;
  const selectedCustom = custom.find((s) => s.id === selected);

  const updateCustom = (next: CustomSystem[]) => {
    setCustom(next);
    saveCustomSystems(next);
  };
  const saveSystem = () => {
    const name = newName.trim();
    if (!name) return;
    const { correctPoints, wrongPoints, blankPoints, guessCorrection } = rules;
    updateCustom([
      ...custom.filter((s) => s.name !== name),
      { id: crypto.randomUUID(), name, correctPoints, wrongPoints, blankPoints, guessCorrection },
    ]);
    setNewName("");
  };

  const weighted = rules.questionWeights.some((w) => w !== 1);
  const summary = useRulesSummary(rules);

  return (
    <CollapsibleSection title={t("rules.title")} description={summary}>
      <div className="flex flex-col gap-8">
        {issues.length > 0 && (
          <Alert variant="destructive">
            <TriangleAlert />
            <AlertDescription>
              <p>{t("rules.errors.title")}</p>
              <ul className="list-disc pl-4">
                {issues.map((issue) => (
                  <li key={JSON.stringify(issue)}>{t(`rules.errors.${issue.code}`, issue)}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        <Group title={t("rules.points")}>
          <div className="flex flex-wrap items-end gap-3">
            <Select
              value={selected}
              onValueChange={(id) => {
                const s =
                  BUILT_IN_SYSTEMS.find((b) => b.id === id) ?? custom.find((c) => c.id === id);
                if (s) applySystem(s);
              }}
            >
              <SelectTrigger className="h-11 min-w-64" aria-label={t("rules.points")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {BUILT_IN_SYSTEMS.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {t(`rules.presets.${s.id}`)}
                  </SelectItem>
                ))}
                {custom.length > 0 && (
                  <>
                    <SelectSeparator />
                    <SelectGroup>
                      <SelectLabel>{t("rules.mySystems")}</SelectLabel>
                      {custom.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </>
                )}
                {selected === CUSTOM && (
                  <SelectItem value={CUSTOM} disabled>
                    {t("rules.presets.custom")}
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
            {selectedCustom && (
              <Button
                variant="ghost"
                size="lg"
                className="h-11"
                onClick={() => updateCustom(custom.filter((s) => s.id !== selectedCustom.id))}
              >
                <Trash2 />
                {t("rules.deleteSystem")}
              </Button>
            )}
          </div>
          <p className="text-muted-foreground text-sm">
            {selected === CUSTOM || selectedCustom
              ? t("rules.presetHelp.custom")
              : t(`rules.presetHelp.${selected}`)}
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label={t("rules.correctPoints")} htmlFor={ids.correct}>
              <NumberField
                id={ids.correct}
                className="h-11"
                value={rules.correctPoints}
                min={0}
                onValueChange={(v) => set({ correctPoints: v })}
              />
            </Field>
            <Field
              label={t("rules.wrongPoints")}
              htmlFor={ids.wrong}
              hint={
                rules.guessCorrection
                  ? t("rules.guessHint", { n: rules.optionCount - 1 })
                  : undefined
              }
            >
              <NumberField
                id={ids.wrong}
                className="h-11"
                value={rules.wrongPoints}
                disabled={rules.guessCorrection}
                onValueChange={(v) => set({ wrongPoints: v })}
              />
            </Field>
            <Field label={t("rules.blankPoints")} htmlFor={ids.blank}>
              <NumberField
                id={ids.blank}
                className="h-11"
                value={rules.blankPoints}
                onValueChange={(v) => set({ blankPoints: v })}
              />
            </Field>
          </div>
          <CheckboxField
            label={t("rules.guessCorrection")}
            description={t("rules.guessCorrectionHelp")}
            checked={rules.guessCorrection}
            onChange={(e) => set({ guessCorrection: e.target.checked })}
          />
          {selected === CUSTOM && (
            <div className="flex flex-wrap items-end gap-3 rounded-lg bg-muted/50 p-4">
              <Field label={t("rules.saveSystemLabel")} htmlFor={ids.name}>
                <Input
                  id={ids.name}
                  className="h-11 w-64"
                  value={newName}
                  placeholder={t("rules.saveSystemPlaceholder")}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && saveSystem()}
                />
              </Field>
              <Button
                variant="outline"
                size="lg"
                className="h-11"
                disabled={!newName.trim()}
                onClick={saveSystem}
              >
                <Save />
                {t("rules.saveSystem")}
              </Button>
            </div>
          )}
        </Group>

        <Group title={t("rules.options")}>
          <SegmentedControl
            label={t("rules.options")}
            value={rules.optionCount}
            onChange={(n) => set({ optionCount: n })}
            options={[
              { value: 4, label: "A–D" },
              { value: 5, label: "A–E" },
            ]}
          />
        </Group>

        <Group title={t("rules.markRange")}>
          <div className="flex flex-wrap items-end gap-4">
            <Field label={t("rules.minMark")} htmlFor={ids.min}>
              <NumberField
                id={ids.min}
                className="h-11 w-28"
                value={rules.minMark}
                onValueChange={(v) => set({ minMark: v })}
              />
            </Field>
            <Field label={t("rules.maxMark")} htmlFor={ids.max}>
              <NumberField
                id={ids.max}
                className="h-11 w-28"
                value={rules.maxMark}
                onValueChange={(v) => set({ maxMark: v })}
              />
            </Field>
            <div className="flex flex-col gap-1.5">
              <span className="font-medium text-sm">{t("rules.decimals")}</span>
              <SegmentedControl
                label={t("rules.decimals")}
                value={rules.decimals}
                onChange={(d) => set({ decimals: d })}
                options={[
                  { value: 0, label: "75" },
                  { value: 1, label: fmt(75.3) },
                  { value: 2, label: fmt(75.33) },
                ]}
              />
            </div>
          </div>
          <p className="text-muted-foreground text-sm">{t("rules.markRangeHelp")}</p>
        </Group>

        <Group title={t("rules.kkm")}>
          <CheckboxField
            label={t("rules.useKkm")}
            description={t("rules.useKkmHelp")}
            checked={rules.passingMark !== null}
            onChange={(e) =>
              set({
                passingMark: e.target.checked
                  ? Math.round(rules.minMark + (rules.maxMark - rules.minMark) * 0.75)
                  : null,
              })
            }
          />
          {rules.passingMark !== null && (
            <Field label={t("rules.kkmValue")} htmlFor={ids.kkm}>
              <NumberField
                id={ids.kkm}
                className="h-11 w-28"
                value={rules.passingMark}
                onValueChange={(v) => set({ passingMark: v })}
              />
            </Field>
          )}
        </Group>

        <Group title={t("rules.weights")}>
          <p className="text-muted-foreground text-sm">{t("rules.weightsHelp")}</p>
          <div className="flex flex-wrap items-end gap-3 rounded-lg bg-muted/50 p-4">
            <span className="pb-3 text-sm">{t("rules.bulkFrom")}</span>
            <NumberField
              aria-label={t("rules.bulkFromLabel")}
              className="h-11 w-20 bg-background"
              value={bulk.from}
              min={1}
              max={questionCount}
              onValueChange={(v) => setBulk({ ...bulk, from: Math.round(v) })}
            />
            <span className="pb-3 text-sm">{t("rules.bulkTo")}</span>
            <NumberField
              aria-label={t("rules.bulkToLabel")}
              className="h-11 w-20 bg-background"
              value={bulk.to}
              min={1}
              max={questionCount}
              onValueChange={(v) => setBulk({ ...bulk, to: Math.round(v) })}
            />
            <span className="pb-3 text-sm">{t("rules.bulkWeight")}</span>
            <NumberField
              aria-label={t("rules.bulkWeightLabel")}
              className="h-11 w-20 bg-background"
              value={bulk.weight}
              min={0}
              onValueChange={(v) => setBulk({ ...bulk, weight: v })}
            />
            <Button
              size="lg"
              className="h-11"
              onClick={() =>
                set({
                  questionWeights: setWeights(
                    rules.questionWeights,
                    questionCount,
                    bulk.from,
                    bulk.to,
                    bulk.weight,
                  ),
                })
              }
            >
              {t("rules.bulkApply")}
            </Button>
            {weighted && (
              <Button
                variant="ghost"
                size="lg"
                className="h-11"
                onClick={() =>
                  set({ questionWeights: Array.from({ length: questionCount }, () => 1) })
                }
              >
                {t("rules.resetWeights")}
              </Button>
            )}
          </div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
            {Array.from({ length: questionCount }, (_, i) => (
              <div
                // biome-ignore lint/suspicious/noArrayIndexKey: the position is the question number.
                key={i}
                className="flex items-center gap-1.5 rounded-lg border px-2 py-1"
              >
                <span
                  aria-hidden
                  className="w-7 text-right text-muted-foreground text-xs tabular-nums"
                >
                  {i + 1}
                </span>
                <NumberField
                  aria-label={t("rules.weightOf", { n: i + 1 })}
                  className="h-9 px-2 text-center"
                  value={rules.questionWeights[i] ?? 1}
                  min={0}
                  onValueChange={(v) => {
                    const next = Array.from(
                      { length: questionCount },
                      (_, j) => rules.questionWeights[j] ?? 1,
                    );
                    next[i] = v;
                    set({ questionWeights: next });
                  }}
                />
              </div>
            ))}
          </div>
        </Group>
      </div>
    </CollapsibleSection>
  );
}
