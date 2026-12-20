import { Download, LoaderCircle, RefreshCw, Sparkles, TriangleAlert } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { appUpdater, type Updater, type UpdateState, useUpdateState } from "./updater";

/** Checks for an update when the app opens and asks before installing it. */
export function UpdateBanner({ updater = appUpdater() }: { updater?: Updater }) {
  const state = useUpdateState(updater);

  useEffect(() => {
    void updater.check({ quiet: true });
  }, [updater]);

  const show =
    (state.kind === "available" && !state.dismissed) ||
    state.kind === "downloading" ||
    state.kind === "restarting" ||
    (state.kind === "failed" && state.during === "install");

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
        >
          <UpdateAlert state={state} updater={updater} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function UpdateAlert({ state, updater }: { state: UpdateState; updater: Updater }) {
  const { t } = useTranslation();
  if (state.kind === "failed") {
    return (
      <Alert variant="destructive">
        <TriangleAlert />
        <AlertTitle>{t("updates.installFailed")}</AlertTitle>
        <AlertDescription className="flex flex-col gap-3">
          <span>{state.message}</span>
          <Button variant="outline" className="h-11 self-start" onClick={() => updater.check()}>
            <RefreshCw />
            {t("updates.retry")}
          </Button>
        </AlertDescription>
      </Alert>
    );
  }
  if (state.kind === "downloading" || state.kind === "restarting") {
    return (
      <Alert>
        <LoaderCircle className="animate-spin" />
        <AlertTitle>
          {state.kind === "restarting"
            ? t("updates.restarting")
            : state.percent === null
              ? t("updates.downloading", { version: state.version })
              : t("updates.downloadingPercent", { version: state.version, percent: state.percent })}
        </AlertTitle>
        <AlertDescription>
          {state.kind === "downloading" && (
            <div
              className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={state.percent ?? undefined}
            >
              <div
                className="h-full bg-brand-gradient transition-[width]"
                style={{ width: `${state.percent ?? 10}%` }}
              />
            </div>
          )}
          <span className="mt-2 block">{t("updates.keepOpen")}</span>
        </AlertDescription>
      </Alert>
    );
  }
  if (state.kind !== "available") return null;
  return (
    <Alert className="border-primary/40 bg-primary/5">
      <Sparkles className="text-primary" />
      <AlertTitle>{t("updates.available", { version: state.version })}</AlertTitle>
      <AlertDescription className="flex flex-col gap-3">
        <span>{t("updates.availableHint")}</span>
        {state.notes && (
          <details className="text-sm">
            <summary className="cursor-pointer font-medium">{t("updates.notes")}</summary>
            <p className="mt-2 whitespace-pre-line text-muted-foreground">{state.notes}</p>
          </details>
        )}
        <div className="flex flex-wrap gap-2">
          <Button className="h-11" onClick={() => void updater.install()}>
            <Download />
            {t("updates.install")}
          </Button>
          <Button variant="ghost" className="h-11" onClick={() => updater.dismiss()}>
            {t("updates.later")}
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}

/** The update row of the About page: the state and a button to check now. */
export function UpdateStatus({ updater = appUpdater() }: { updater?: Updater }) {
  const { t } = useTranslation();
  const state = useUpdateState(updater);
  const busy =
    state.kind === "checking" || state.kind === "downloading" || state.kind === "restarting";
  const text: Record<UpdateState["kind"], string> = {
    idle: t("updates.status.idle"),
    unsupported: t("updates.status.unsupported"),
    checking: t("updates.status.checking"),
    upToDate: t("updates.status.upToDate"),
    available: state.kind === "available" ? t("updates.available", { version: state.version }) : "",
    downloading: t("updates.status.installing"),
    restarting: t("updates.restarting"),
    failed:
      state.kind === "failed"
        ? `${t(state.during === "check" ? "updates.checkFailed" : "updates.installFailed")} ${state.message}`
        : "",
  };
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm" role="status">
        {text[state.kind]}
      </p>
      {state.kind !== "unsupported" && (
        <div className="flex flex-wrap gap-2">
          {state.kind === "available" ? (
            <Button className="h-11" onClick={() => void updater.install()}>
              <Download />
              {t("updates.install")}
            </Button>
          ) : (
            <Button
              variant="outline"
              className="h-11"
              disabled={busy}
              onClick={() => void updater.check()}
            >
              <RefreshCw className={busy ? "animate-spin" : undefined} />
              {t("updates.checkNow")}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
