import type { AnalysisMeta, Translate } from "@/features/analysis/analysis-report";
import { formatRanges } from "@/features/exams/document";
import type { Cell, TableReport, Tone } from "@/features/reports/table-report";
import type { AchievementBands } from "@/types/objectives";
import { type AchievementLevel, LEVELS, type ObjectiveAnalysis } from "./objectives";

export const LEVEL_TONE: Record<AchievementLevel, Tone> = {
  needsGuidance: "bad",
  fair: "warn",
  good: "good",
  veryGood: "good",
};

/** The ranges of each achievement level, e.g. "0–40", "41–65", "66–85", "86–100". */
export function bandRanges(bands: AchievementBands): Record<AchievementLevel, string> {
  return {
    needsGuidance: `0–${bands[0]}`,
    fair: `${bands[0] + 1}–${bands[1]}`,
    good: `${bands[1] + 1}–${bands[2]}`,
    veryGood: `${bands[2] + 1}–100`,
  };
}

/** Achievement per learning objective as a report for Excel, Word and PDF. */
export function buildObjectivesReport(
  analysis: ObjectiveAnalysis,
  meta: AnalysisMeta,
  t: Translate,
  formatNumber: (value: number, decimals?: number) => string,
): TableReport {
  const withClass =
    meta.className === null && new Set(analysis.students.map((s) => s.className)).size > 1;
  const ranges = bandRanges(analysis.bands);

  const recap: Cell[][] = analysis.rows.map((r) => [
    r.objective.code,
    r.objective.description,
    formatRanges(r.questions) || "–",
    r.average,
    r.level ? { value: t(`objectives.level.${r.level}`), tone: LEVEL_TONE[r.level] } : null,
    { value: r.achieved, tone: "good" },
    { value: r.notAchieved, tone: r.notAchieved > 0 ? "bad" : "muted" },
  ]);

  const students: Cell[][] = analysis.students.map((s, i) => [
    i + 1,
    s.name,
    ...(withClass ? [s.className || "–"] : []),
    ...s.objectives.map(
      (o): Cell =>
        o.percent === null ? null : { value: o.percent, tone: o.achieved ? "good" : "bad" },
    ),
    s.remedial.join(", ") || "–",
  ]);
  const codes = analysis.rows.map((r) => r.objective.code || "?");

  return {
    title: t("objectives.report.title"),
    subtitle: meta.title,
    facts: [
      [t("analysis.facts.exam"), meta.title],
      ...(meta.subject ? [[t("analysis.facts.subject"), meta.subject] as [string, string]] : []),
      ...(meta.date ? [[t("analysis.facts.date"), meta.date] as [string, string]] : []),
      [t("analysis.facts.class"), meta.className ?? t("analysis.facts.allClasses")],
      [t("analysis.facts.students"), String(analysis.students.length)],
      [t("objectives.threshold"), `${formatNumber(analysis.threshold, 0)}%`],
      [
        t("objectives.report.levels"),
        LEVELS.map((l) => `${t(`objectives.level.${l}`)} ${ranges[l]}`).join(" · "),
      ],
    ],
    sections: [
      {
        kind: "table",
        title: t("objectives.recapTitle"),
        sheet: t("objectives.report.recapSheet"),
        headers: [
          t("objectives.columns.code"),
          t("objectives.columns.objective"),
          t("objectives.columns.questions"),
          t("objectives.columns.average"),
          t("objectives.columns.level"),
          t("objectives.columns.achieved"),
          t("objectives.columns.notAchieved"),
        ],
        rows: recap,
        decimals: [undefined, undefined, undefined, 1],
        widths: [1.2, 5, 1.5, 1.2, 1.6, 1.2, 1.2],
        leftAligned: [0, 1],
      },
      {
        kind: "table",
        title: t("objectives.studentsTitle"),
        sheet: t("objectives.report.studentsSheet"),
        headers: [
          t("export.columns.number"),
          t("export.columns.name"),
          ...(withClass ? [t("export.columns.class")] : []),
          ...codes,
          t("objectives.columns.remedial"),
        ],
        rows: students,
        decimals: [undefined, undefined, ...(withClass ? [undefined] : []), ...codes.map(() => 1)],
        widths: [0.7, 4, ...(withClass ? [1.2] : []), ...codes.map(() => 1.1), 2.5],
        leftAligned: [1],
      },
      {
        kind: "paragraphs",
        title: t("objectives.report.notAchievedTitle"),
        lines: analysis.rows.map(
          (r) =>
            `${r.objective.code}: ${r.notAchievedNames.join(", ") || t("objectives.report.none")}`,
        ),
      },
    ],
    footer: t("report.footer"),
    landscape: analysis.rows.length > 6,
    formatNumber,
  };
}
