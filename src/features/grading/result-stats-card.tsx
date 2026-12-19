import { ArrowDown, ArrowUp, BadgeCheck, Sigma } from "lucide-react";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { CopyImageButton } from "@/components/copy-image-button";
import { StatTile } from "@/components/stat-tile";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useNumberFormat } from "@/lib/format";
import type { ScoringRules, StudentResult } from "@/types/exam";
import { resultStats } from "./scoring";

/** Average, highest and lowest mark, plus how many passed when there is a KKM. */
export function ResultStatsCard({
  results,
  rules,
}: {
  results: StudentResult[];
  rules: ScoringRules;
}) {
  const { t } = useTranslation();
  const fmt = useNumberFormat();
  const ref = useRef<HTMLDivElement>(null);
  const stats = resultStats(results, rules);

  return (
    <Card className="gap-4">
      <CardHeader className="flex items-center justify-between">
        <CardTitle>{t("stats.title")}</CardTitle>
        <CopyImageButton target={ref} fileName={`${t("stats.title")}.png`} />
      </CardHeader>
      <CardContent>
        <div ref={ref} className="flex flex-col gap-3 bg-card">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile icon={Sigma} label={t("stats.average")} value={fmt(stats.average)} />
            <StatTile icon={ArrowUp} label={t("stats.highest")} value={fmt(stats.highest)} />
            <StatTile icon={ArrowDown} label={t("stats.lowest")} value={fmt(stats.lowest)} />
            {stats.passed !== null && (
              <StatTile
                icon={BadgeCheck}
                label={t("stats.passed", { value: fmt(rules.passingMark ?? 0) })}
                value={`${stats.passed}/${stats.count}`}
              />
            )}
          </div>
          {stats.passed !== null && stats.count > 0 && (
            <div className="flex flex-col gap-1.5">
              <div className="flex h-3 overflow-hidden rounded-full bg-red-500/20">
                <div
                  className="h-full bg-emerald-500"
                  style={{ width: `${(stats.passed / stats.count) * 100}%` }}
                />
              </div>
              <p className="text-muted-foreground text-sm">
                {t("stats.passedSummary", {
                  passed: stats.passed,
                  notPassed: stats.count - stats.passed,
                  percent: fmt(Math.round((stats.passed / stats.count) * 1000) / 10),
                })}
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
