import { useTranslation } from "react-i18next";
import type { StudentReportLabels } from "@/features/reports/student-report";

/** The student report's text in the current language. */
export function useStudentReportLabels(weightingFactor: number): StudentReportLabels {
  const { t, i18n } = useTranslation();
  const factor = new Intl.NumberFormat(i18n.language).format(weightingFactor);

  return {
    subtitle: t("report.subtitle"),
    className: t("results.class"),
    summary: t("report.summary"),
    correct: t("results.correct"),
    wrong: t("results.wrong"),
    blank: t("results.blank"),
    rawMark: t("results.rawMark"),
    weightedMark:
      weightingFactor === 1
        ? t("results.weightedMark")
        : `${t("results.weightedMark")} (×${factor})`,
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
