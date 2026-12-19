import { FileDown, FolderOpen, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useDateFormat } from "@/lib/format";
import type { ExamSummary } from "@/types/exam";

/** The exams saved on this device, newest first. */
export function SavedExams({
  exams,
  onOpen,
  onExport,
  onRemove,
}: {
  exams: ExamSummary[];
  onOpen: (id: string) => void;
  onExport: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  const { t } = useTranslation();
  const formatDate = useDateFormat();
  const [confirming, setConfirming] = useState<string | null>(null);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("exams.savedTitle")}</CardTitle>
        <CardDescription>{t("exams.savedDescription")}</CardDescription>
      </CardHeader>
      <CardContent>
        {exams.length === 0 ? (
          <p className="rounded-lg bg-muted/50 p-4 text-muted-foreground text-sm">
            {t("exams.savedEmpty")}
          </p>
        ) : (
          <ul className="flex flex-col divide-y">
            {exams.map((e) => {
              const title = e.title.trim() || t("exams.untitled");
              const meta = [
                e.subject,
                e.date && formatDate(e.date),
                t("exams.summaryCounts", { questions: e.questionCount, students: e.studentCount }),
                e.classNames.join(", "),
              ].filter(Boolean);
              return (
                <li key={e.id} className="flex flex-wrap items-center gap-2 py-2">
                  <button
                    type="button"
                    onClick={() => onOpen(e.id)}
                    className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-md px-2 text-left outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <FolderOpen className="size-5 shrink-0 text-primary" aria-hidden />
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-medium">{title}</span>
                      <span className="truncate text-muted-foreground text-sm">
                        {meta.join(" · ")}
                      </span>
                    </span>
                  </button>
                  {confirming === e.id ? (
                    <div className="flex items-center gap-2">
                      <Button
                        variant="destructive"
                        className="h-11"
                        onClick={() => {
                          setConfirming(null);
                          onRemove(e.id);
                        }}
                      >
                        {t("exams.confirmRemove")}
                      </Button>
                      <Button variant="ghost" className="h-11" onClick={() => setConfirming(null)}>
                        {t("exams.cancel")}
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-11"
                        aria-label={t("exams.exportNamed", { title })}
                        title={t("exams.exportFile")}
                        onClick={() => onExport(e.id)}
                      >
                        <FileDown />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-11 text-muted-foreground hover:text-destructive"
                        aria-label={t("exams.removeNamed", { title })}
                        title={t("exams.remove")}
                        onClick={() => setConfirming(e.id)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
