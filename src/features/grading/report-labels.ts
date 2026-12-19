import { useTranslation } from "react-i18next";
import type { StudentReportLabels } from "@/features/reports/student-report";
import { useNumberFormat } from "@/lib/format";
import type { ScoringRules } from "@/types/exam";
import { useRulesSummary } from "./rules-summary";

/** The student report's text in the current language, for the given rules. */
export function useStudentReportLabels(rules: ScoringRules | null): StudentReportLabels {
  const { t } = useTranslation();
  const format = useNumberFormat();
  const rulesNote = useRulesSummary(rules);

  return {
    subtitle: t("report.subtitle"),
    className: t("results.class"),
    summary: t("report.summary"),
    correct: t("results.correct"),
    wrong: t("results.wrong"),
    blank: t("results.blank"),
    score: t("results.score"),
    mark: t("results.mark"),
    rulesNote: t("report.rules", { rules: rulesNote }),
    passing:
      rules?.passingMark == null
        ? null
        : {
            label: t("results.statusWithKkm", { value: format(rules.passingMark) }),
            passed: t("results.passed"),
            notPassed: t("results.notPassed"),
          },
    points: t("results.points"),
    format,
    breakdown: t("report.breakdown"),
    question: t("results.question"),
    answer: t("results.answer"),
    key: t("results.key"),
    result: t("report.result"),
    status: {
      correct: t("results.status.correct"),
      wrong: t("results.status.wrong"),
      blank: t("results.status.blank"),
    },
    footer: t("report.footer"),
  };
}
