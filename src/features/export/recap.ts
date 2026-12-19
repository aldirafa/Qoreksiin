import type { Translate } from "@/features/analysis/analysis-report";
import { classNamesOf } from "@/features/exams/document";
import { resultStats } from "@/features/grading/scoring";
import type {
  Cell,
  ReportSection,
  ReportTable,
  TableReport,
} from "@/features/reports/table-report";
import type { ScoringRules, StudentResult } from "@/types/exam";

/** Whether the recap ranks students, and among whom. */
export type RankScope = "none" | "class" | "all";
/** Excel only: one sheet per class, or every class on one sheet with a class column. */
export type SheetLayout = "perClass" | "single";

export interface RecapOptions {
  rank: RankScope;
  layout: SheetLayout;
}

export const DEFAULT_RECAP_OPTIONS: RecapOptions = { rank: "none", layout: "perClass" };

const OPTIONS_KEY = "qoreksiin.exportOptions";

export function loadRecapOptions(): RecapOptions {
  try {
    const raw = JSON.parse(globalThis.localStorage?.getItem(OPTIONS_KEY) ?? "null");
    return {
      rank: ["none", "class", "all"].includes(raw?.rank) ? raw.rank : DEFAULT_RECAP_OPTIONS.rank,
      layout: ["perClass", "single"].includes(raw?.layout)
        ? raw.layout
        : DEFAULT_RECAP_OPTIONS.layout,
    };
  } catch {
    return DEFAULT_RECAP_OPTIONS;
  }
}

export function saveRecapOptions(options: RecapOptions): void {
  globalThis.localStorage?.setItem(OPTIONS_KEY, JSON.stringify(options));
}

/**
 * Ranks by mark, highest first. Equal marks share a rank and the next rank skips (1, 2, 2, 4).
 * With `class`, each class is ranked on its own. Returns ranks by result id.
 */
export function rankResults(
  results: readonly StudentResult[],
  scope: RankScope,
): Map<string, number> {
  const ranks = new Map<string, number>();
  if (scope === "none") return ranks;
  const groups = new Map<string, StudentResult[]>();
  for (const r of results) {
    const key = scope === "class" ? r.className : "";
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  for (const group of groups.values()) {
    const sorted = [...group].sort((a, b) => b.mark - a.mark);
    sorted.forEach((r, i) => {
      const previous = sorted[i - 1];
      const rank = previous && previous.mark === r.mark ? (ranks.get(previous.id) ?? i + 1) : i + 1;
      ranks.set(r.id, rank);
    });
  }
  return ranks;
}

export interface RecapMeta {
  title: string;
  subject: string;
  /** Already formatted for display. */
  date: string;
  /** The class shown, or null for all classes. */
  className: string | null;
  /** One line describing the scoring rules. */
  rulesNote: string;
}

const STATUS_TONE = { correct: "good", wrong: "bad", blank: "muted" } as const;

/**
 * The recap of marks as a report. For Excel (`forExcel`), tables go on their own sheets and each
 * student's answers are added; Word and PDF get the marks only, a table per class when there are
 * several.
 */
export function buildRecapReport(
  results: readonly StudentResult[],
  rules: ScoringRules,
  meta: RecapMeta,
  options: RecapOptions,
  forExcel: boolean,
  t: Translate,
  formatNumber: (value: number, decimals?: number) => string,
): TableReport {
  const classes = classNamesOf(results.map((r) => ({ ...r, answers: [] })));
  const byClass = classes.length > 1 && (!forExcel || options.layout === "perClass");
  const ranks = rankResults(results, options.rank);
  const hasKkm = rules.passingMark !== null;
  const questionCount = results[0]?.answers.length ?? 0;
  const markDecimals = rules.decimals;

  const recapTable = (
    rows: readonly StudentResult[],
    withClass: boolean,
  ): Omit<ReportTable, "title"> => {
    const headers = [
      t("export.columns.number"),
      t("export.columns.name"),
      ...(withClass ? [t("export.columns.class")] : []),
      t("results.correct"),
      t("results.wrong"),
      t("results.blank"),
      t("results.score"),
      t("results.mark"),
      ...(hasKkm ? [t("export.columns.status")] : []),
      ...(options.rank !== "none" ? [t(`export.columns.rank.${options.rank}`)] : []),
    ];
    const body: Cell[][] = rows.map((r, i) => [
      i + 1,
      r.name,
      ...(withClass ? [r.className || "–"] : []),
      r.correct,
      r.wrong,
      r.blank,
      r.score,
      { value: r.mark, bold: true },
      ...(hasKkm
        ? [
            r.passed
              ? { value: t("results.passed"), tone: "good" as const }
              : { value: t("results.notPassed"), tone: "bad" as const },
          ]
        : []),
      ...(options.rank !== "none" ? [ranks.get(r.id) ?? null] : []),
    ]);
    const nameCol = 1;
    return {
      kind: "table",
      headers,
      rows: body,
      decimals: headers.map((_, c) =>
        c === headers.indexOf(t("results.mark")) ? markDecimals : undefined,
      ),
      widths: headers.map((_, c) => (c === nameCol ? 4 : withClass && c === 2 ? 1.4 : 1)),
      leftAligned: [nameCol],
    };
  };

  const answersTable = (
    rows: readonly StudentResult[],
    withClass: boolean,
  ): Omit<ReportTable, "title"> => ({
    kind: "table",
    headers: [
      t("export.columns.number"),
      t("export.columns.name"),
      ...(withClass ? [t("export.columns.class")] : []),
      ...Array.from({ length: questionCount }, (_, q) => String(q + 1)),
    ],
    rows: [
      [
        "",
        { value: t("results.key"), bold: true },
        ...(withClass ? [""] : []),
        ...(rows[0]?.answers.map((a) => ({ value: a.key, bold: true })) ?? []),
      ],
      ...rows.map((r, i) => [
        i + 1,
        r.name,
        ...(withClass ? [r.className || "–"] : []),
        ...r.answers.map((a) => ({ value: a.answer || "–", tone: STATUS_TONE[a.status] })),
      ]),
    ],
    widths: [1, 5, ...(withClass ? [2] : []), ...Array(questionCount).fill(0.7)],
    leftAligned: [1],
  });

  const sections: ReportSection[] = [];
  if (byClass) {
    for (const c of classes) {
      const rows = results.filter((r) => r.className === c);
      sections.push({
        ...recapTable(rows, false),
        title: t("export.classTitle", { name: c }),
        ...(forExcel ? { sheet: c } : {}),
      } as ReportTable);
    }
    const unclassed = results.filter((r) => !r.className);
    if (unclassed.length > 0) {
      sections.push({
        ...recapTable(unclassed, false),
        title: t("export.noClass"),
        ...(forExcel ? { sheet: t("export.noClass") } : {}),
      } as ReportTable);
    }
    if (forExcel) {
      for (const c of classes) {
        sections.push({
          ...answersTable(
            results.filter((r) => r.className === c),
            false,
          ),
          title: t("export.answersTitle", { name: c }),
          sheet: t("export.answersSheet", { name: c }),
        } as ReportTable);
      }
    }
  } else {
    const withClass = classes.length > 0 && meta.className === null;
    sections.push({
      ...recapTable(results, withClass),
      title: t("export.recapTitle"),
      ...(forExcel ? { sheet: t("export.recapSheet") } : {}),
    } as ReportTable);
    if (forExcel) {
      sections.push({
        ...answersTable(results, withClass),
        title: t("export.answersAllTitle"),
        sheet: t("export.answersAllSheet"),
      } as ReportTable);
    }
  }

  const stats = resultStats([...results], rules);
  const f = (n: number, d: number = markDecimals) => formatNumber(n, d);
  const facts: [string, string][] = [
    [t("analysis.facts.exam"), meta.title],
    ...(meta.subject ? [[t("analysis.facts.subject"), meta.subject] as [string, string]] : []),
    ...(meta.date ? [[t("analysis.facts.date"), meta.date] as [string, string]] : []),
    [
      t("analysis.facts.class"),
      meta.className ?? (classes.join(", ") || t("analysis.facts.allClasses")),
    ],
    [t("analysis.facts.students"), String(stats.count)],
    [t("analysis.facts.questions"), String(questionCount)],
    [t("export.facts.rules"), meta.rulesNote],
    [t("stats.average"), f(stats.average, markDecimals + 1)],
    [t("stats.highest"), f(stats.highest)],
    [t("stats.lowest"), f(stats.lowest)],
    ...(stats.passed !== null
      ? [
          [
            t("export.facts.passed"),
            t("export.facts.passedValue", { passed: stats.passed, count: stats.count }),
          ] as [string, string],
        ]
      : []),
  ];

  return {
    title: t("export.reportTitle"),
    subtitle: meta.title,
    facts,
    sections,
    footer: t("report.footer"),
    landscape: false,
    formatNumber,
  };
}
