import {
  ExternalLink,
  ImageUp,
  KeyRound,
  LoaderCircle,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { type DragEvent, useCallback, useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { inDesktop } from "@/lib/tauri";
import { cn } from "@/lib/utils";
import { deleteAiKey, hasAiKey, saveAiKey } from "./client";
import { AI_PROVIDERS, AiError, PROVIDERS } from "./providers";
import type { AiSettings } from "./settings";

/** Sends photos the OMR cannot read (handwriting, other sheets, marked papers) to an online AI. */
export function AiPhotoCard({
  settings,
  onSettingsChange,
  onFiles,
  disabled,
}: {
  settings: AiSettings;
  onSettingsChange: (settings: AiSettings) => void;
  onFiles: (files: File[]) => void;
  /** Why photos cannot be read yet (e.g. no questions), or null. */
  disabled: string | null;
}) {
  const { t } = useTranslation();
  const desktop = inDesktop();
  const provider = settings.provider;
  const info = PROVIDERS[provider];
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const [keyText, setKeyText] = useState("");
  const [keyBusy, setKeyBusy] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const modelId = useId();
  const urlId = useId();
  const keyId = useId();

  const refreshKey = useCallback(async () => {
    if (!desktop) return;
    try {
      setHasKey(await hasAiKey(provider));
      setKeyError(null);
    } catch (e) {
      setHasKey(false);
      setKeyError(e instanceof AiError ? t(`ai.error.${e.code}`) : String(e));
    }
  }, [desktop, provider, t]);

  useEffect(() => {
    setHasKey(null);
    setKeyText("");
    void refreshKey();
  }, [refreshKey]);

  const consented = Boolean(settings.consent[provider]);
  const customReady =
    provider !== "custom" ||
    (settings.customBaseUrl.trim() !== "" && settings.models.custom.trim() !== "");
  const keyReady = !info.keyRequired || hasKey === true;
  const ready = desktop && consented && keyReady && customReady;
  const showSettings = editing || !keyReady || !customReady;

  const update = (patch: Partial<AiSettings>) => onSettingsChange({ ...settings, ...patch });

  const storeKey = async () => {
    setKeyBusy(true);
    setKeyError(null);
    try {
      await saveAiKey(provider, keyText);
      setKeyText("");
      await refreshKey();
    } catch (e) {
      setKeyError(e instanceof AiError ? t(`ai.error.${e.code}`) : t("ai.error.badKey"));
    } finally {
      setKeyBusy(false);
    }
  };

  const removeKey = async () => {
    setKeyBusy(true);
    try {
      await deleteAiKey(provider);
      await refreshKey();
    } finally {
      setKeyBusy(false);
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (ready && !disabled) onFiles(Array.from(e.dataTransfer.files));
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="size-5 text-primary" aria-hidden />
          {t("ai.title")}
        </CardTitle>
        <CardDescription>{t("ai.description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {!desktop ? (
          <Alert>
            <TriangleAlert />
            <AlertDescription>{t("ai.desktopOnly")}</AlertDescription>
          </Alert>
        ) : (
          <>
            {showSettings ? (
              <div className="flex flex-col gap-4 rounded-lg border p-4">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="flex flex-col gap-1.5">
                    <span className="font-medium text-sm">{t("ai.provider")}</span>
                    <Select
                      value={provider}
                      onValueChange={(v) => update({ provider: v as AiSettings["provider"] })}
                    >
                      <SelectTrigger className="h-11 w-60" aria-label={t("ai.provider")}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {AI_PROVIDERS.map((p) => (
                          <SelectItem key={p} value={p}>
                            {PROVIDERS[p].label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor={modelId} className="font-medium text-sm">
                      {t("ai.model")}
                    </label>
                    <Input
                      id={modelId}
                      className="h-11 w-64 font-mono text-sm"
                      value={settings.models[provider]}
                      placeholder={info.defaultModel || t("ai.modelPlaceholder")}
                      spellCheck={false}
                      onChange={(e) =>
                        update({ models: { ...settings.models, [provider]: e.target.value } })
                      }
                    />
                  </div>
                  {provider === "custom" && (
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor={urlId} className="font-medium text-sm">
                        {t("ai.baseUrl")}
                      </label>
                      <Input
                        id={urlId}
                        className="h-11 w-72 font-mono text-sm"
                        value={settings.customBaseUrl}
                        placeholder="http://localhost:11434/v1"
                        spellCheck={false}
                        onChange={(e) => update({ customBaseUrl: e.target.value })}
                      />
                    </div>
                  )}
                </div>
                <p className="text-muted-foreground text-sm">{t(`ai.hint.${provider}`)}</p>

                <div className="flex flex-col gap-2">
                  <span className="flex items-center gap-2 font-medium text-sm">
                    <KeyRound className="size-4" aria-hidden />
                    {info.keyRequired ? t("ai.key") : t("ai.keyOptional")}
                  </span>
                  {hasKey ? (
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-sm">{t("ai.keySaved")}</span>
                      <Button
                        variant="outline"
                        className="h-11"
                        onClick={removeKey}
                        disabled={keyBusy}
                      >
                        <Trash2 />
                        {t("ai.keyDelete")}
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      <Input
                        id={keyId}
                        type="password"
                        autoComplete="off"
                        className="h-11 w-72"
                        value={keyText}
                        aria-label={t("ai.key")}
                        placeholder={t("ai.keyPlaceholder")}
                        onChange={(e) => setKeyText(e.target.value)}
                      />
                      <Button
                        className="h-11"
                        onClick={storeKey}
                        disabled={keyBusy || keyText.trim() === ""}
                      >
                        {keyBusy ? <LoaderCircle className="animate-spin" /> : <KeyRound />}
                        {t("ai.keySave")}
                      </Button>
                      {info.keyUrl && (
                        <a
                          href={info.keyUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1.5 font-medium text-primary text-sm underline-offset-4 hover:underline"
                        >
                          <ExternalLink className="size-4" aria-hidden />
                          {t("ai.getKey")}
                        </a>
                      )}
                    </div>
                  )}
                  <p className="text-muted-foreground text-xs">{t("ai.keyPrivacy")}</p>
                  {keyError && <p className="text-destructive text-sm">{keyError}</p>}
                </div>
                {editing && keyReady && customReady && (
                  <Button
                    variant="outline"
                    className="h-11 self-start"
                    onClick={() => setEditing(false)}
                  >
                    {t("ai.done")}
                  </Button>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3 rounded-lg bg-muted/50 px-4 py-3">
                <span className="text-sm">
                  {t("ai.summary", {
                    provider: info.label,
                    model: settings.models[provider].trim() || info.defaultModel,
                  })}
                </span>
                <Button variant="ghost" className="h-11" onClick={() => setEditing(true)}>
                  <Settings2 />
                  {t("ai.change")}
                </Button>
              </div>
            )}

            {keyReady && customReady && !consented && (
              <Alert>
                <ShieldCheck />
                <AlertTitle>{t("ai.consentTitle", { provider: info.label })}</AlertTitle>
                <AlertDescription className="flex flex-col gap-3">
                  <p>{t("ai.consentText", { provider: info.label })}</p>
                  <Button
                    className="h-11 self-start"
                    onClick={() =>
                      update({
                        consent: { ...settings.consent, [provider]: new Date().toISOString() },
                      })
                    }
                  >
                    {t("ai.consentAgree", { provider: info.label })}
                  </Button>
                </AlertDescription>
              </Alert>
            )}

            <button
              type="button"
              disabled={!ready || Boolean(disabled)}
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                if (ready) setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={cn(
                "flex min-h-36 flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-8 py-6 text-center outline-none transition-colors",
                "focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50",
                dragging
                  ? "border-primary bg-primary/10"
                  : "border-border enabled:hover:border-primary/60 enabled:hover:bg-primary/5",
              )}
            >
              <input
                ref={fileRef}
                type="file"
                multiple
                accept="image/*,.pdf,application/pdf"
                className="sr-only"
                tabIndex={-1}
                aria-label={t("ai.pickFiles")}
                onChange={(e) => {
                  if (e.target.files) onFiles(Array.from(e.target.files));
                  e.target.value = "";
                }}
              />
              <span className="flex size-12 items-center justify-center rounded-full bg-brand-gradient text-white shadow-md">
                <ImageUp className="size-6" aria-hidden />
              </span>
              <span className="flex flex-col gap-1">
                <span className="font-semibold text-base">{t("ai.dropTitle")}</span>
                <span className="text-muted-foreground text-sm">
                  {disabled ?? t("ai.dropHint")}
                </span>
              </span>
            </button>

            {consented && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground text-sm">
                <span>{t("ai.consentGiven", { provider: info.label })}</span>
                <button
                  type="button"
                  className="min-h-11 font-medium text-primary underline-offset-4 hover:underline"
                  onClick={() => {
                    const consent = { ...settings.consent };
                    delete consent[provider];
                    update({ consent });
                  }}
                >
                  {t("ai.consentRevoke")}
                </button>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
