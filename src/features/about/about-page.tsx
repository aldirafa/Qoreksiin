import { BookOpen, ExternalLink, Scale, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { BrandMark } from "@/components/brand-mark";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { UpdateStatus } from "@/features/updates/update-banner";
import { type AppInfo, getAppInfo, inDesktop } from "@/lib/tauri";

export const REPO_URL = "https://github.com/aldirafa/Qoreksiin";
export const GUIDE_URL = `${REPO_URL}/wiki`;

export function AboutPage() {
  const { t } = useTranslation();
  const [info, setInfo] = useState<AppInfo | null>(null);

  useEffect(() => {
    void getAppInfo().then(setInfo);
  }, []);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-4">
        <BrandMark className="size-14 rounded-2xl [&_svg]:size-9" />
        <div>
          <h2 className="font-semibold text-2xl tracking-tight">{t("app.name")}</h2>
          <p className="text-muted-foreground">{t("app.tagline")}</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("about.statusTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            <dt className="text-muted-foreground">{t("about.version")}</dt>
            <dd>{info?.version ?? "—"}</dd>
            <dt className="text-muted-foreground">{t("about.platform")}</dt>
            <dd>{info ? `${info.os} (${info.arch})` : "—"}</dd>
            <dt className="text-muted-foreground">{t("about.runtime")}</dt>
            <dd>{inDesktop() ? t("about.runtimeDesktop") : t("about.runtimeBrowser")}</dd>
          </dl>
        </CardContent>
      </Card>

      {inDesktop() && (
        <Card>
          <CardHeader>
            <CardTitle>{t("updates.title")}</CardTitle>
          </CardHeader>
          <CardContent>
            <UpdateStatus />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="flex flex-col gap-4 text-sm">
          <p className="flex gap-3">
            <ShieldCheck className="size-5 shrink-0 text-primary" aria-hidden />
            {t("about.privacy")}
          </p>
          <p className="flex gap-3">
            <Scale className="size-5 shrink-0 text-primary" aria-hidden />
            {t("about.license")}
          </p>
          <a
            href={GUIDE_URL}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 font-medium text-primary underline-offset-4 hover:underline"
          >
            <BookOpen className="size-4" aria-hidden />
            {t("about.guide")}
          </a>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 font-medium text-primary underline-offset-4 hover:underline"
          >
            <ExternalLink className="size-4" aria-hidden />
            {t("about.source")}
          </a>
          <p className="text-muted-foreground">{t("about.sister")}</p>
        </CardContent>
      </Card>
    </div>
  );
}
