import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";

/** "Tuntas" / "Belum tuntas"; renders nothing when the exam has no KKM. */
export function PassBadge({ passed }: { passed: boolean | null }) {
  const { t } = useTranslation();
  if (passed === null) return null;
  return (
    <Badge variant={passed ? "success" : "destructive"}>
      {passed ? t("results.passed") : t("results.notPassed")}
    </Badge>
  );
}
