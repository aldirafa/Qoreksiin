import { formatRanges } from "@/features/exams/document";
import type { Cell, TableReport, Tone } from "@/features/reports/table-report";
import type {
  DifficultyLevel,
  DiscriminationLevel,
  DistractorStatus,
  ItemAnalysis,
  ItemStats,
  Recommendation,
  ReliabilityLevel,
  RevisionReason,
} from "./item-analysis";

/** Translates a key under `analysis`, like i18next's `t`. */
export type Translate = (key: string, options?: Record<string, unknown>) => string;

export interface AnalysisMeta {
  title: string;
  subject: string;
  /** Already formatted for display. */
  date: string;
  /** The class analyzed, or null for all students. */
  className: string | null;
}

export const DIFFICULTY_TONE: Record<DifficultyLevel, Tone> = {
  hard: "warn",
  medium: "good",
  easy: "warn",
};
export const DISCRIMINATION_TONE: Record<DiscriminationLevel, Tone> = {
  excellent: "good",
  good: "good",
  fair: "warn",
  poor: "bad",
  negative: "bad",
};
export const RECOMMENDATION_TONE: Record<Recommendation, Tone> = {
  accept: "good",
  revise: "warn",
  discard: "bad",
};
export const DISTRACTOR_TONE: Record<DistractorStatus, Tone> = {
  works: "good",
  rarelyChosen: "warn",
  attractsUpper: "bad",
};
export const RELIABILITY_TONE: Record<ReliabilityLevel, Tone> = {
  high: "good",
  fair: "warn",
  low: "bad",
};

/** Why an item should be revised, as one line. */
export function reasonsText(item: ItemStats, t: Translate): string {
  return item.reasons
    .map((r: RevisionReason) =>
      r === "distractors"
        ? t("analysis.reasons.distractors", { options: item.weakDistractors.join(", ") })
        : t(`analysis.reasons.${r}`),
    )
    .join("; ");
}

/** The criteria used, one line each, for the report and the screen. */
export function criteriaLines(analysis: ItemAnalysis, t: Translate): string[] {
  return [
    t("analysis.criteria.scoring"),
    t(analysis.test.halves ? "analysis.criteria.groupsHalves" : "analysis.criteria.groups27"),
    t("analysis.criteria.difficulty"),
    t("analysis.criteria.discrimination"),
    t("analysis.criteria.distractors"),
    t("analysis.criteria.recommendation"),
    t("analysis.criteria.reliability"),
  ];
}

const tone = (value: Cell, t?: Tone): Cell => (t ? { value: value as string, tone: t } : value);

/** The item analysis as a report for Excel, Word and PDF. */
export function buildAnalysisReport(
  analysis: ItemAnalysis,
  meta: AnalysisMeta,
  t: Translate,
  formatNumber: (value: number, decimals?: number) => string,
): TableReport {
  const { test, items } = analysis;
  const f2 = (n: number | null) => (n === null ? "–" : formatNumber(n, 2));
  const reliability = test.reliability ? ` (${t(`analysis.reliability.${test.reliability}`)})` : "";

  const facts: [string, string][] = [
    [t("analysis.facts.exam"), meta.title],
    ...(meta.subject ? [[t("analysis.facts.subject"), meta.subject] as [string, string]] : []),
    ...(meta.date ? [[t("analysis.facts.date"), meta.date] as [string, string]] : []),
    [t("analysis.facts.class"), meta.className ?? t("analysis.facts.allClasses")],
    [t("analysis.facts.students"), String(test.students)],
    [t("analysis.facts.questions"), String(test.questions)],
    [
      t("analysis.facts.groups"),
      t(test.halves ? "analysis.groupsHalves" : "analysis.groups27", { count: test.groupSize }),
    ],
    [t("analysis.facts.mean"), `${f2(test.mean)} / ${test.questions}`],
    [t("analysis.facts.sd"), f2(test.sd)],
    [t("analysis.facts.kr20"), `${f2(test.kr20)}${reliability}`],
    [t("analysis.facts.kr21"), f2(test.kr21)],
  ];

  const byRecommendation = (r: Recommendation) =>
    items.filter((i) => i.recommendation === r).map((i) => i.question);
  const summaryRows: Cell[][] = (["accept", "revise", "discard"] as const).map((r) => {
    const questions = byRecommendation(r);
    return [
      { value: t(`analysis.recommendation.${r}`), tone: RECOMMENDATION_TONE[r], bold: true },
      questions.length,
      formatRanges(questions) || "–",
    ];
  });

  const itemRows: Cell[][] = items.map((i) => [
    i.question,
    i.key,
    i.correct,
    i.blank,
    i.difficulty,
    tone(t(`analysis.difficulty.${i.difficultyLevel}`), DIFFICULTY_TONE[i.difficultyLevel]),
    i.discrimination,
    i.discriminationLevel
      ? tone(
          t(`analysis.discrimination.${i.discriminationLevel}`),
          DISCRIMINATION_TONE[i.discriminationLevel],
        )
      : null,
    i.pointBiserial,
    i.recommendation
      ? {
          value: t(`analysis.recommendation.${i.recommendation}`),
          tone: RECOMMENDATION_TONE[i.recommendation],
          bold: true,
        }
      : null,
    reasonsText(i, t) || "",
  ]);

  const optionRows: Cell[][] = items.flatMap((i) =>
    i.options.map((o) => [
      i.question,
      o.option,
      o.isKey ? t("analysis.columns.keyMark") : "",
      o.count,
      o.share * 100,
      o.upper,
      o.lower,
      o.status ? tone(t(`analysis.distractor.${o.status}`), DISTRACTOR_TONE[o.status]) : null,
    ]),
  );

  const columns = (keys: string[]) => keys.map((k) => t(`analysis.columns.${k}`));

  return {
    title: t("analysis.reportTitle"),
    subtitle: meta.title,
    facts,
    landscape: true,
    formatNumber,
    footer: t("analysis.footer"),
    sections: [
      ...(test.fewStudents
        ? [
            {
              kind: "paragraphs" as const,
              title: t("analysis.noteTitle"),
              lines: [t("analysis.fewStudents", { count: test.students })],
            },
          ]
        : []),
      {
        kind: "table",
        title: t("analysis.summaryTitle"),
        headers: columns(["recommendation", "count", "questions"]),
        rows: summaryRows,
        widths: [2, 1, 6],
        leftAligned: [2],
      },
      {
        kind: "table",
        title: t("analysis.itemsTitle"),
        sheet: t("analysis.itemsSheet"),
        headers: columns([
          "question",
          "key",
          "correct",
          "blank",
          "p",
          "difficulty",
          "d",
          "discrimination",
          "rpbis",
          "recommendation",
          "notes",
        ]),
        rows: itemRows,
        decimals: [0, undefined, 0, 0, 2, undefined, 2, undefined, 2],
        widths: [1, 1, 1, 1, 1, 1.6, 1, 1.8, 1, 1.6, 4],
        leftAligned: [10],
      },
      {
        kind: "table",
        title: t("analysis.optionsTitle"),
        sheet: t("analysis.optionsSheet"),
        headers: columns([
          "question",
          "option",
          "key",
          "chosen",
          "percent",
          "upper",
          "lower",
          "status",
        ]),
        rows: optionRows,
        decimals: [0, undefined, undefined, 0, 1, 0, 0],
        widths: [1, 1, 1, 1, 1, 1, 1, 3],
      },
      { kind: "paragraphs", title: t("analysis.criteriaTitle"), lines: criteriaLines(analysis, t) },
    ],
  };
}
