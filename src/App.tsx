import { ClipboardCheck, Info, Target, Users } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { BrandMark } from "@/components/brand-mark";
import { LanguageSelect } from "@/components/language-select";
import { ThemeToggle } from "@/components/theme-toggle";
import { AboutPage } from "@/features/about/about-page";
import { ClassesPage } from "@/features/classes/classes-page";
import { GradingPage } from "@/features/grading/grading-page";
import { BanksPage } from "@/features/objectives/banks-page";
import { UpdateBanner } from "@/features/updates/update-banner";
import { cn } from "@/lib/utils";

export type Page = "grading" | "classes" | "banks" | "about";

const NAV: { page: Page; icon: typeof Info }[] = [
  { page: "grading", icon: ClipboardCheck },
  { page: "classes", icon: Users },
  { page: "banks", icon: Target },
  { page: "about", icon: Info },
];

export default function App() {
  const { t } = useTranslation();
  const [page, setPage] = useState<Page>("grading");

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex items-center justify-between gap-4 border-b px-6 py-3">
        <div className="flex items-center gap-2.5">
          <BrandMark />
          <h1 className="font-semibold text-lg">{t("app.name")}</h1>
        </div>
        <div className="flex items-center gap-2">
          <LanguageSelect />
          <ThemeToggle />
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <nav aria-label="Main" className="flex w-52 shrink-0 flex-col gap-1 border-r p-3">
          {NAV.map(({ page: p, icon: Icon }) => (
            <button
              key={p}
              type="button"
              aria-current={page === p ? "page" : undefined}
              onClick={() => setPage(p)}
              className={cn(
                "flex min-h-10 items-center gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-accent",
                page === p && "bg-primary/10 font-medium text-primary hover:bg-primary/15",
              )}
            >
              <Icon className="size-4" aria-hidden />
              {t(`nav.${p}`)}
            </button>
          ))}
        </nav>

        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-6">
            <UpdateBanner />
            {page === "grading" ? (
              <GradingPage />
            ) : page === "classes" ? (
              <ClassesPage />
            ) : page === "banks" ? (
              <BanksPage />
            ) : (
              <AboutPage />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
