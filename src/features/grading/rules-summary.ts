import { useTranslation } from "react-i18next";
import { useNumberFormat } from "@/lib/format";
import type { ScoringRules } from "@/types/exam";
import { BUILT_IN_SYSTEMS, loadCustomSystems, samePoints } from "./rules";

/** One line describing the rules, e.g. "Standar · nilai 0–100 · KKM 75 · bobot per soal". */
export function useRulesSummary(rules: ScoringRules | null): string {
  const { t } = useTranslation();
  const fmt = useNumberFormat();
  if (!rules) return "";

  const builtIn = BUILT_IN_SYSTEMS.find((s) => samePoints(s, rules));
  const custom = builtIn ? undefined : loadCustomSystems().find((s) => samePoints(s, rules));
  const system = builtIn
    ? t(`rules.presets.${builtIn.id}`)
    : custom
      ? custom.name
      : t("rules.customPoints", {
          correct: fmt(rules.correctPoints),
          wrong: fmt(rules.wrongPoints),
          blank: fmt(rules.blankPoints),
        });

  return [
    system,
    t("rules.rangeShort", { min: fmt(rules.minMark), max: fmt(rules.maxMark) }),
    rules.passingMark === null ? null : t("rules.kkmShort", { value: fmt(rules.passingMark) }),
    rules.questionWeights.some((w) => w !== 1) ? t("rules.weighted") : null,
  ]
    .filter(Boolean)
    .join(" · ");
}
