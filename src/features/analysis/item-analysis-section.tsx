import { ChevronDown, FileSpreadsheet, FileText, FileType2, TriangleAlert } from "lucide-react";
import { Fragment, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { CollapsibleSection } from "@/components/collapsible-section";
import { LetterBadge } from "@/components/letter-badge";
import { StatTile } from "@/components/stat-tile";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Tone } from "@/features/reports/table-report";
import { FILE_TYPES, type FileType, saveFile } from "@/lib/save-file";
import { cn } from "@/lib/utils";
import type { Exam } from "@/types/exam";
import {
  type AnalysisMeta,
  buildAnalysisReport,
  criteriaLines,
  DIFFICULTY_TONE,
  DISCRIMINATION_TONE,
  DISTRACTOR_TONE,
  RECOMMENDATION_TONE,
  RELIABILITY_TONE,
  reasonsText,
  type Translate,
} from "./analysis-report";
import { analyzeItems, countRecommendations, type ItemStats } from "./item-analysis";

const TONE_CLASS: Record<Tone, string> = {
  good: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  warn: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  bad: "bg-red-500/15 text-red-700 dark:text-red-300",
  muted: "bg-muted text-muted-foreground",
};

function ToneBadge({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <Badge variant="outline" className={cn("border-transparent font-medium", TONE_CLASS[tone])}>
      {children}
    </Badge>
  );
}

type Format = "xlsx" | "docx" | "pdf";

function useNumber() {
  const { i18n } = useTranslation();
  return (value: number, decimals = 2) => {
    // Avoid "-0,00" for small negative values.
    const rounded = Number(value.toFixed(decimals));
    return new Intl.NumberFormat(i18n.language, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(rounded === 0 ? 0 : rounded);
  };
}

function OptionDetail({ item }: { item: ItemStats }) {
  const { t } = useTranslation();
  const num = useNumber();
  return (
    <div className="flex flex-col gap-2 py-2">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {item.options.map((o) => (
          <div
            key={o.option}
            className={cn(
              "flex items-center gap-3 rounded-lg border p-2.5",
              o.isKey && "border-emerald-500/50 bg-emerald-500/5",
            )}
          >
            <LetterBadge letter={o.option} />
            <div className="flex min-w-0 flex-col gap-0.5 text-sm">
              <span className="tabular-nums">
                {t("analysis.optionLine", {
                  count: o.count,
                  percent: num(o.share * 100, 0),
                  upper: o.upper,
                  lower: o.lower,
                })}
              </span>
              {o.isKey ? (
                <span className="text-emerald-700 text-xs dark:text-emerald-300">
                  {t("analysis.columns.keyMark")}
                </span>
              ) : (
                o.status && (
                  <span className="w-fit">
                    <ToneBadge tone={DISTRACTOR_TONE[o.status]}>
                      {t(`analysis.distractor.${o.status}`)}
                    </ToneBadge>
                  </span>
                )
              )}
            </div>
          </div>
        ))}
      </div>
      {(item.blank > 0 || item.invalid > 0) && (
        <p className="text-muted-foreground text-sm">
          {t("analysis.blankLine", { blank: item.blank, invalid: item.invalid })}
        </p>
      )}
    </div>
  );
}

/** Item analysis of the shown students, with downloads as Excel, Word and PDF. */
export function ItemAnalysisSection({
  exam,
  optionCount,
  meta,
}: {
  exam: Exam;
  optionCount: 4 | 5;
  meta: AnalysisMeta;
}) {
  const { t } = useTranslation();
  const tr: Translate = (key, options) => String(t(key, options as never));
  const num = useNumber();
  const analysis = useMemo(() => analyzeItems(exam, optionCount), [exam, optionCount]);
  const counts = countRecommendations(analysis.items);
  const [open, setOpen] = useState<number | null>(null);
  const [busy, setBusy] = useState<Format | null>(null);
  const { test } = analysis;
  const f2 = (n: number | null) => (n === null ? "–" : num(n, 2));

  const download = async (format: Format) => {
    setBusy(format);
    try {
      const report = buildAnalysisReport(analysis, meta, tr, (v, d) => num(v, d ?? 2));
      const base = [t("analysis.fileName"), meta.title, meta.className].filter(Boolean).join(" ");
      const types: Record<Format, FileType> = {
        xlsx: FILE_TYPES.xlsx,
        docx: FILE_TYPES.docx,
        pdf: FILE_TYPES.pdf,
      };
      let data: Uint8Array | Blob;
      if (format === "xlsx")
        data = await (await import("@/features/reports/render-xlsx")).reportToXlsx(report);
      else if (format === "docx")
        data = await (await import("@/features/reports/render-docx")).reportToDocx(report);
      else data = await (await import("@/features/reports/render-pdf")).reportToPdf(report);
      await saveFile(data, `${base}.${format}`, types[format]);
    } finally {
      setBusy(null);
    }
  };

  const description = [
    test.kr20 !== null &&
      `KR-20 ${f2(test.kr20)}${test.reliability ? ` (${t(`analysis.reliability.${test.reliability}`)})` : ""}`,
    t("analysis.countsLine", counts),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <CollapsibleSection title={t("analysis.title")} description={description}>
      <div className="flex flex-col gap-5">
        {test.fewStudents && (
          <Alert>
            <TriangleAlert />
            <AlertDescription>
              {t("analysis.fewStudents", { count: test.students })}
            </AlertDescription>
          </Alert>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile
            label={t("analysis.facts.kr20")}
            value={f2(test.kr20)}
            hint={test.reliability ? t(`analysis.reliability.${test.reliability}`) : undefined}
          />
          <StatTile label={t("analysis.facts.kr21")} value={f2(test.kr21)} />
          <StatTile
            label={t("analysis.facts.mean")}
            value={`${f2(test.mean)} / ${test.questions}`}
            hint={t("analysis.sdHint", { sd: f2(test.sd) })}
          />
          <StatTile
            label={t("analysis.facts.groups")}
            value={test.groupSize}
            hint={t(test.halves ? "analysis.groupsHalvesShort" : "analysis.groups27Short")}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(["accept", "revise", "discard"] as const).map((r) => (
            <ToneBadge key={r} tone={RECOMMENDATION_TONE[r]}>
              {t(`analysis.recommendation.${r}`)}: {counts[r]}
            </ToneBadge>
          ))}
          {test.reliability && (
            <ToneBadge tone={RELIABILITY_TONE[test.reliability]}>
              {t("analysis.reliabilityBadge", {
                level: t(`analysis.reliability.${test.reliability}`),
              })}
            </ToneBadge>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            className="h-11"
            disabled={busy !== null}
            onClick={() => download("xlsx")}
          >
            <FileSpreadsheet />
            {busy === "xlsx" ? t("analysis.preparing") : t("analysis.download.xlsx")}
          </Button>
          <Button
            variant="outline"
            className="h-11"
            disabled={busy !== null}
            onClick={() => download("docx")}
          >
            <FileText />
            {busy === "docx" ? t("analysis.preparing") : t("analysis.download.docx")}
          </Button>
          <Button
            variant="outline"
            className="h-11"
            disabled={busy !== null}
            onClick={() => download("pdf")}
          >
            <FileType2 />
            {busy === "pdf" ? t("analysis.preparing") : t("analysis.download.pdf")}
          </Button>
        </div>

        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-muted-foreground">
              <tr>
                {["question", "key", "p", "d", "rpbis", "recommendation"].map((c) => (
                  <th key={c} scope="col" className="px-3 py-2 text-left font-medium">
                    {t(`analysis.columns.${c}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {analysis.items.map((item) => {
                const expanded = open === item.question;
                const reasons = reasonsText(item, tr);
                return (
                  <Fragment key={item.question}>
                    <tr className="border-t align-top">
                      <td className="px-3 py-2">
                        <button
                          type="button"
                          aria-expanded={expanded}
                          aria-label={t("analysis.toggleOptions", { question: item.question })}
                          onClick={() => setOpen(expanded ? null : item.question)}
                          className="flex min-h-9 items-center gap-1 rounded-md pr-2 font-medium tabular-nums outline-none hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring/50"
                        >
                          <ChevronDown
                            className={cn("size-4 transition-transform", !expanded && "-rotate-90")}
                            aria-hidden
                          />
                          {item.question}
                        </button>
                      </td>
                      <td className="px-3 py-2">
                        <LetterBadge letter={item.key} />
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex flex-col items-start gap-1">
                          <span className="tabular-nums">{f2(item.difficulty)}</span>
                          <ToneBadge tone={DIFFICULTY_TONE[item.difficultyLevel]}>
                            {t(`analysis.difficulty.${item.difficultyLevel}`)}
                          </ToneBadge>
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex flex-col items-start gap-1">
                          <span className="tabular-nums">{f2(item.discrimination)}</span>
                          {item.discriminationLevel && (
                            <ToneBadge tone={DISCRIMINATION_TONE[item.discriminationLevel]}>
                              {t(`analysis.discrimination.${item.discriminationLevel}`)}
                            </ToneBadge>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2 tabular-nums">{f2(item.pointBiserial)}</td>
                      <td className="px-3 py-2">
                        <div className="flex flex-col items-start gap-1">
                          {item.recommendation ? (
                            <ToneBadge tone={RECOMMENDATION_TONE[item.recommendation]}>
                              {t(`analysis.recommendation.${item.recommendation}`)}
                            </ToneBadge>
                          ) : (
                            "–"
                          )}
                          {reasons && (
                            <span className="text-muted-foreground text-xs">{reasons}</span>
                          )}
                        </div>
                      </td>
                    </tr>
                    {expanded && (
                      <tr className="bg-muted/20">
                        <td colSpan={6} className="px-3">
                          <OptionDetail item={item} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-1 rounded-lg bg-muted/50 p-4 text-sm">
          <p className="font-medium">{t("analysis.criteriaTitle")}</p>
          <ul className="list-disc pl-4 text-muted-foreground">
            {criteriaLines(analysis, tr).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      </div>
    </CollapsibleSection>
  );
}
