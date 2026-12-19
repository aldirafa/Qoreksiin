import { useTranslation } from "react-i18next";
import { CollapsibleSection } from "@/components/collapsible-section";
import type { ScoringRules, StudentResult } from "@/types/exam";
import { StudentCard } from "./student-card";

export function StudentResults({
  results,
  questionCount,
  rules,
}: {
  results: StudentResult[];
  questionCount: number;
  rules: ScoringRules;
}) {
  const { t } = useTranslation();
  return (
    <CollapsibleSection
      title={t("results.perStudentTitle")}
      description={t("results.perStudentDescription")}
    >
      <div className="flex flex-col gap-2">
        {results.map((r) => (
          <StudentCard key={r.id} result={r} questionCount={questionCount} rules={rules} />
        ))}
      </div>
    </CollapsibleSection>
  );
}
