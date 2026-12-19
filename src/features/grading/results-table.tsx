import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { CollapsibleSection } from "@/components/collapsible-section";
import { CopyImageButton } from "@/components/copy-image-button";
import type { StudentResult } from "@/types/exam";

/** All students' marks in one table. */
export function ResultsTable({ results }: { results: StudentResult[] }) {
  const { t } = useTranslation();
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
              <th className="px-3 py-2.5 text-right font-medium">{t("results.rawMark")}</th>
              <th className="px-3 py-2.5 text-right font-medium">{t("results.weightedMark")}</th>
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
                <td className="px-3 py-2.5 text-right tabular-nums">{r.rawMark}</td>
                <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                  {r.weightedMark}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </CollapsibleSection>
  );
}
