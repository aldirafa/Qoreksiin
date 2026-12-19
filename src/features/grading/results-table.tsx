import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { CollapsibleSection } from "@/components/collapsible-section";
import { CopyImageButton } from "@/components/copy-image-button";
import { useNumberFormat } from "@/lib/format";
import type { ScoringRules, StudentResult } from "@/types/exam";
import { PassBadge } from "./pass-badge";

/** All students' marks in one table. */
export function ResultsTable({
  results,
  rules,
}: {
  results: StudentResult[];
  rules: ScoringRules;
}) {
  const { t } = useTranslation();
  const fmt = useNumberFormat();
  const showStatus = rules.passingMark !== null;
  const tableRef = useRef<HTMLDivElement>(null);
  const showClass = results.some((r) => r.className);

  return (
    <CollapsibleSection
      title={t("results.tableTitle")}
      description={t("results.tableDescription")}
      defaultOpen
      actions={<CopyImageButton target={tableRef} fileName={`${t("results.tableTitle")}.png`} />}
    >
      <div ref={tableRef} className="overflow-x-auto rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/60 text-muted-foreground">
            <tr className="text-left">
              <th className="px-3 py-2.5 font-medium">#</th>
              <th className="px-3 py-2.5 font-medium">{t("results.name")}</th>
              {showClass && <th className="px-3 py-2.5 font-medium">{t("results.class")}</th>}
              <th className="px-3 py-2.5 text-right font-medium">{t("results.correct")}</th>
              <th className="px-3 py-2.5 text-right font-medium">{t("results.wrong")}</th>
              <th className="px-3 py-2.5 text-right font-medium">{t("results.blank")}</th>
              <th className="px-3 py-2.5 text-right font-medium">{t("results.score")}</th>
              <th className="px-3 py-2.5 text-right font-medium">{t("results.mark")}</th>
              {showStatus && (
                <th className="px-3 py-2.5 font-medium">{t("results.status.title")}</th>
              )}
            </tr>
          </thead>
          <tbody>
            {results.map((r, i) => (
              <tr key={r.id} className="border-t">
                <td className="px-3 py-2.5 text-muted-foreground tabular-nums">{i + 1}</td>
                <td className="px-3 py-2.5 font-medium">{r.name}</td>
                {showClass && <td className="px-3 py-2.5">{r.className}</td>}
                <td className="px-3 py-2.5 text-right text-emerald-700 tabular-nums dark:text-emerald-400">
                  {r.correct}
                </td>
                <td className="px-3 py-2.5 text-right text-red-700 tabular-nums dark:text-red-400">
                  {r.wrong}
                </td>
                <td className="px-3 py-2.5 text-right text-muted-foreground tabular-nums">
                  {r.blank}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums">{fmt(r.score)}</td>
                <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{fmt(r.mark)}</td>
                {showStatus && (
                  <td className="px-3 py-2.5">
                    <PassBadge passed={r.passed} />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </CollapsibleSection>
  );
}
