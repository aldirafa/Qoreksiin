import { FileSpreadsheet, FileText, FileType2, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { CollapsibleSection } from "@/components/collapsible-section";
import { NumberField } from "@/components/number-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AnalysisMeta, Translate } from "@/features/analysis/analysis-report";
import { formatRanges } from "@/features/exams/document";
import type { Tone } from "@/features/reports/table-report";
import { FILE_TYPES, type FileType, saveFile } from "@/lib/save-file";
import { cn } from "@/lib/utils";
import type { ScoringRules, StudentResult } from "@/types/exam";
import type { AchievementBands, ExamObjectives } from "@/types/objectives";
import {
  analyzeObjectives,
  DEFAULT_BANDS,
  effectiveThreshold,
  LEVELS,
  validBands,
} from "./objectives";
import { bandRanges, buildObjectivesReport, LEVEL_TONE } from "./objectives-report";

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

/** Achievement per learning objective of the shown students, with downloads. */
export function ObjectivesSection({
  results,
  objectives,
  rules,
  meta,
  onChange,
}: {
  results: StudentResult[];
  objectives: ExamObjectives;
  rules: ScoringRules;
  meta: AnalysisMeta;
  onChange: (objectives: ExamObjectives) => void;
}) {
  const { t, i18n } = useTranslation();
  const tr: Translate = (key, options) => String(t(key, options as never));
  const num = (value: number, decimals = 1) =>
    new Intl.NumberFormat(i18n.language, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(value);
  const analysis = useMemo(
    () => analyzeObjectives(results, objectives, rules),
    [results, objectives, rules],
  );
  const [bandsDraft, setBandsDraft] = useState<AchievementBands>(objectives.bands);
  const [busy, setBusy] = useState<Format | null>(null);
  const kkmThreshold = effectiveThreshold({ ...objectives, threshold: null }, rules);
  const ranges = bandRanges(analysis.bands);
  const withClass = meta.className === null && new Set(results.map((r) => r.className)).size > 1;

  const setBand = (i: 0 | 1 | 2, value: number) => {
    const next = [...bandsDraft] as AchievementBands;
    next[i] = value;
    setBandsDraft(next);
    if (validBands(next)) onChange({ ...objectives, bands: next });
  };

  const download = async (format: Format) => {
    setBusy(format);
    try {
      const report = buildObjectivesReport(analysis, meta, tr, (v, d) => num(v, d ?? 1));
      const base = [t("objectives.report.fileName"), meta.title, meta.className]
        .filter(Boolean)
        .join(" ");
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

  const reached = analysis.rows.filter(
    (r) => r.average !== null && r.average >= analysis.threshold,
  );

  return (
    <CollapsibleSection
      title={t("objectives.analysisTitle")}
      description={t("objectives.analysisSummary", {
        count: analysis.rows.length,
        reached: reached.length,
        threshold: num(analysis.threshold, 0),
      })}
    >
      <div className="flex flex-col gap-5 pb-4">
        {analysis.unassigned.length > 0 && (
          <Alert>
            <TriangleAlert />
            <AlertDescription>
              {t("objectives.unassigned", {
                count: analysis.unassigned.length,
                questions: formatRanges(analysis.unassigned),
              })}
            </AlertDescription>
          </Alert>
        )}

        <div className="flex flex-wrap items-end gap-x-6 gap-y-4 rounded-lg bg-muted/50 p-4">
          <div className="flex flex-col gap-1.5">
            <span className="font-medium text-sm">{t("objectives.threshold")}</span>
            <div className="flex items-center gap-2">
              <NumberField
                className="h-11 w-20 bg-background"
                value={analysis.threshold}
                min={0}
                max={100}
                aria-label={t("objectives.threshold")}
                onValueChange={(threshold) => onChange({ ...objectives, threshold })}
              />
              <span className="text-sm">%</span>
              {objectives.threshold !== null && (
                <Button
                  variant="ghost"
                  className="h-11"
                  onClick={() => onChange({ ...objectives, threshold: null })}
                >
                  {t("objectives.followKkm", { value: num(kkmThreshold, 0) })}
                </Button>
              )}
            </div>
            {objectives.threshold === null && (
              <span className="text-muted-foreground text-xs">
                {rules.passingMark === null
                  ? t("objectives.thresholdDefault")
                  : t("objectives.thresholdFromKkm")}
              </span>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="font-medium text-sm">{t("objectives.bandsLabel")}</span>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {([0, 1, 2] as const).map((i) => (
                <span key={i} className="flex items-center gap-1.5">
                  {t(`objectives.level.${LEVELS[i]}`)} ≤
                  <NumberField
                    className="h-11 w-16 bg-background"
                    value={bandsDraft[i]}
                    min={1}
                    max={99}
                    aria-label={t("objectives.bandUpper", {
                      level: t(`objectives.level.${LEVELS[i]}`),
                    })}
                    aria-invalid={!validBands(bandsDraft)}
                    onValueChange={(v) => setBand(i, Math.trunc(v))}
                  />
                </span>
              ))}
              {bandsDraft.join() !== DEFAULT_BANDS.join() && (
                <Button
                  variant="ghost"
                  className="h-11"
                  onClick={() => {
                    setBandsDraft([...DEFAULT_BANDS]);
                    onChange({ ...objectives, bands: [...DEFAULT_BANDS] });
                  }}
                >
                  {t("objectives.resetBands")}
                </Button>
              )}
            </div>
            <span className="text-muted-foreground text-xs">
              {LEVELS.map((l) => `${t(`objectives.level.${l}`)} ${ranges[l]}`).join(" · ")}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ["xlsx", FileSpreadsheet],
              ["docx", FileText],
              ["pdf", FileType2],
            ] as const
          ).map(([format, Icon]) => (
            <Button
              key={format}
              variant="outline"
              className="h-11"
              disabled={busy !== null || results.length === 0}
              onClick={() => download(format)}
            >
              <Icon />
              {busy === format ? t("analysis.preparing") : t(`analysis.download.${format}`)}
            </Button>
          ))}
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="font-medium">{t("objectives.recapTitle")}</h3>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-muted-foreground">
                <tr>
                  {["code", "objective", "questions", "average", "level", "achieved"].map((c) => (
                    <th key={c} scope="col" className="px-3 py-2 text-left font-medium">
                      {t(`objectives.columns.${c}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {analysis.rows.map((r) => (
                  <tr key={r.objective.id} className="align-top">
                    <td className="px-3 py-2 font-medium">{r.objective.code}</td>
                    <td className="min-w-48 px-3 py-2">
                      {r.objective.description}
                      {r.notAchievedNames.length > 0 && (
                        <p className="mt-1 text-muted-foreground text-xs">
                          {t("objectives.notAchievedBy", {
                            names: r.notAchievedNames.join(", "),
                          })}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-2 tabular-nums">{formatRanges(r.questions) || "–"}</td>
                    <td className="px-3 py-2 tabular-nums">
                      {r.average === null ? "–" : `${num(r.average)}%`}
                    </td>
                    <td className="px-3 py-2">
                      {r.level && (
                        <ToneBadge tone={LEVEL_TONE[r.level]}>
                          {t(`objectives.level.${r.level}`)}
                        </ToneBadge>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                      {t("objectives.achievedOf", {
                        achieved: r.achieved,
                        count: r.achieved + r.notAchieved,
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="font-medium">{t("objectives.studentsTitle")}</h3>
          <div className="max-h-[32rem] overflow-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted text-muted-foreground">
                <tr>
                  <th scope="col" className="px-3 py-2 text-left font-medium">
                    {t("export.columns.name")}
                  </th>
                  {withClass && (
                    <th scope="col" className="px-3 py-2 text-left font-medium">
                      {t("export.columns.class")}
                    </th>
                  )}
                  {analysis.rows.map((r) => (
                    <th
                      key={r.objective.id}
                      scope="col"
                      className="px-3 py-2 text-center font-medium"
                      title={r.objective.description}
                    >
                      {r.objective.code}
                    </th>
                  ))}
                  <th scope="col" className="px-3 py-2 text-left font-medium">
                    {t("objectives.columns.remedial")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {analysis.students.map((s) => (
                  <tr key={s.id}>
                    <td className="px-3 py-2">{s.name}</td>
                    {withClass && <td className="px-3 py-2">{s.className || "–"}</td>}
                    {s.objectives.map((o, i) => (
                      <td
                        // biome-ignore lint/suspicious/noArrayIndexKey: one cell per objective, in order
                        key={i}
                        className="px-2 py-1.5 text-center tabular-nums"
                      >
                        {o.percent === null ? (
                          "–"
                        ) : (
                          <span
                            className={cn(
                              "inline-block min-w-12 rounded px-1.5 py-0.5",
                              TONE_CLASS[o.achieved ? "good" : "bad"],
                            )}
                          >
                            {num(o.percent, 0)}
                          </span>
                        )}
                      </td>
                    ))}
                    <td className="px-3 py-2">
                      {s.remedial.length === 0 ? (
                        <span className="text-muted-foreground">–</span>
                      ) : (
                        s.remedial.join(", ")
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </CollapsibleSection>
  );
}
