import {
  Camera,
  CameraOff,
  CircleCheck,
  ImageUp,
  LoaderCircle,
  RotateCw,
  ScanLine,
  Sparkles,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { type DragEvent, useEffect, useId, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
import { AiPhotoCard } from "@/features/ai/ai-photo-card";
import { readPhotoWithAi } from "@/features/ai/client";
import type { AnswerFlag } from "@/features/ai/prompt";
import { AiError, type AiProvider, PROVIDERS } from "@/features/ai/providers";
import { type AiSettings, loadAiSettings, saveAiSettings } from "@/features/ai/settings";
import { AnswerGrid, AnswerStringInput } from "@/features/exams/answer-inputs";
import { classNamesOf, isOption } from "@/features/exams/document";
import { cn } from "@/lib/utils";
import type { ExamDocument } from "@/types/exam";
import { ANSWERS, bubbleCenter, MAX_SHEET_QUESTIONS, PAGE } from "./layout";
import type { MarkFlag } from "./omr";
import {
  applyReadings,
  findStudentByName,
  hasAnswers,
  matchReading,
  type SheetMatch,
} from "./sheets";
import {
  grayToUrl,
  imageFileJpeg,
  imageFilePage,
  isPdf,
  type Jpeg,
  OmrReader,
  type PageImage,
  pageJpeg,
  pdfPages,
  videoFramePage,
} from "./sources";

const NEW = "\u0000new";
const NONE = "\u0000none";

/** One page the teacher gave, and what was read from it. */
export interface ScanItem {
  key: number;
  label: string;
  /** Read by the offline LJK reader, or by an online AI from a free-form photo. */
  source: "omr" | "ai";
  provider?: AiProvider;
  status: "reading" | "read" | "failed";
  /** i18n key of the reason it failed, and the service's own words when there are any. */
  failure?: string;
  failureDetail?: string;
  previewUrl?: string;
  /** The photo sent to the AI, kept to try again. */
  photo?: Jpeg;
  match?: SheetMatch;
  absen?: number | null;
  /** Name the AI read from the photo. */
  readName?: string | null;
  flags: (MarkFlag | AnswerFlag)[];
  /** Sheet to fill, NEW for a new student, NONE while not chosen. */
  target: string;
  newName: string;
  newClass: string;
  answers: string[];
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Reads LJK photos, scans and webcam frames, and lets the teacher check them before saving. */
export function LjkScanCard({
  doc,
  onChange,
  items,
  setItems,
  onSaved,
  active,
}: {
  doc: ExamDocument;
  onChange: (doc: ExamDocument) => void;
  items: ScanItem[];
  setItems: (update: (items: ScanItem[]) => ScanItem[]) => void;
  onSaved: () => void;
  active: boolean;
}) {
  const { t } = useTranslation();
  const classes = classNamesOf(doc.sheets);
  const [blankClass, setBlankClass] = useState(classes[0] ?? "");
  const [dragging, setDragging] = useState(false);
  const [camera, setCamera] = useState(false);
  const [saved, setSaved] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const reader = useRef<OmrReader | null>(null);
  const nextKey = useRef(1);
  const queue = useRef(Promise.resolve());
  const classId = useId();
  const classListId = useId();

  useEffect(() => () => reader.current?.dispose(), []);
  useEffect(() => {
    if (!active) setCamera(false);
  }, [active]);

  const questionCount = doc.answerKey.length;
  const optionCount = doc.rules.optionCount;
  const usable = questionCount > 0 && questionCount <= MAX_SHEET_QUESTIONS;

  // The latest exam and class, for pages that finish reading after they changed.
  const latest = useRef({ doc, blankClass });
  latest.current = { doc, blankClass };

  const update = (key: number, patch: Partial<ScanItem>) =>
    setItems((list) => list.map((it) => (it.key === key ? { ...it, ...patch } : it)));

  const readPage = async (page: PageImage, key: number) => {
    reader.current ??= new OmrReader();
    const { reading, preview } = await reader.current.read(page, questionCount, optionCount);
    if (!reading.ok) {
      update(key, { status: "failed", failure: `ljk.failure.${reading.reason}` });
      return;
    }
    const { doc: current, blankClass: cls } = latest.current;
    const match = matchReading(current, reading, cls);
    const absenName =
      reading.absen != null
        ? t("ljk.absenName", { n: pad2(reading.absen) })
        : t("ljk.scanName", { n: key });
    update(key, {
      status: "read",
      previewUrl: preview ? grayToUrl(preview) : undefined,
      match,
      absen: reading.absen,
      flags: reading.flags,
      answers: reading.answers,
      target: match.kind === "student" ? match.sheetId : match.kind === "new" ? NEW : NONE,
      newName: absenName,
      newClass: cls,
    });
  };

  const addPage = (label: string, source: ScanItem["source"] = "omr"): number => {
    const key = nextKey.current++;
    setItems((list) => [
      ...list,
      {
        key,
        label,
        source,
        status: "reading",
        flags: [],
        target: NONE,
        newName: "",
        newClass: "",
        answers: [],
      },
    ]);
    return key;
  };

  /** Pages are read one after another, in the order they were given. */
  const enqueue = (work: () => Promise<void>) => {
    queue.current = queue.current.then(work).catch(() => undefined);
  };

  const addFiles = (files: FileList | File[]) => {
    setSaved(null);
    for (const file of Array.from(files)) {
      if (isPdf(file)) {
        enqueue(async () => {
          try {
            for await (const page of pdfPages(file)) await readPage(page, addPage(page.label));
          } catch {
            const key = addPage(file.name);
            update(key, { status: "failed", failure: "ljk.failure.unreadable" });
          }
        });
      } else {
        const key = addPage(file.name);
        enqueue(async () => {
          try {
            await readPage(await imageFilePage(file), key);
          } catch {
            update(key, { status: "failed", failure: "ljk.failure.unreadable" });
          }
        });
      }
    }
  };

  const capture = (video: HTMLVideoElement) => {
    setSaved(null);
    const n = nextKey.current;
    const key = addPage(t("ljk.cameraShot", { n }));
    const page = videoFramePage(video, "");
    enqueue(() => readPage(page, key));
  };

  const [aiSettings, setAiSettings] = useState<AiSettings>(() => loadAiSettings());
  const changeAiSettings = (next: AiSettings) => {
    setAiSettings(next);
    saveAiSettings(next);
  };
  const latestAi = useRef(aiSettings);
  latestAi.current = aiSettings;

  const readWithAi = async (photo: Jpeg, key: number) => {
    const settings = latestAi.current;
    update(key, {
      status: "reading",
      provider: settings.provider,
      previewUrl: photo.dataUrl,
      photo,
    });
    try {
      const r = await readPhotoWithAi(settings, photo.base64, questionCount, optionCount);
      const { doc: current, blankClass: cls } = latest.current;
      const id = r.name ? findStudentByName(current, r.name, r.className) : null;
      update(key, {
        status: "read",
        match: id ? { kind: "student", sheetId: id, via: "name" } : undefined,
        readName: r.name,
        flags: r.flags,
        answers: r.answers,
        target: id ?? (r.name ? NEW : NONE),
        newName: r.name ?? t("ljk.scanName", { n: key }),
        newClass: r.className ?? cls,
      });
    } catch (e) {
      update(key, {
        status: "failed",
        failure: `ai.error.${e instanceof AiError ? e.code : "server"}`,
        failureDetail: e instanceof AiError ? e.detail : String(e),
      });
    }
  };

  const addAiFiles = (files: File[]) => {
    setSaved(null);
    for (const file of files) {
      if (isPdf(file)) {
        enqueue(async () => {
          try {
            for await (const page of pdfPages(file)) {
              await readWithAi(pageJpeg(page), addPage(page.label, "ai"));
            }
          } catch {
            update(addPage(file.name, "ai"), {
              status: "failed",
              failure: "ljk.failure.unreadable",
            });
          }
        });
      } else {
        const key = addPage(file.name, "ai");
        enqueue(async () => {
          let photo: Jpeg;
          try {
            photo = await imageFileJpeg(file);
          } catch {
            update(key, { status: "failed", failure: "ljk.failure.unreadable" });
            return;
          }
          await readWithAi(photo, key);
        });
      }
    }
  };

  const retry = (item: ScanItem) => {
    const photo = item.photo;
    if (!photo) return;
    update(item.key, { status: "reading", failure: undefined, failureDetail: undefined });
    enqueue(() => readWithAi(photo, item.key));
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    addFiles(e.dataTransfer.files);
  };

  const readItems = items.filter((it) => it.status === "read");
  const ready = readItems.filter((it) => it.target !== NONE);
  const reading = items.some((it) => it.status === "reading");

  const save = () => {
    const next = applyReadings(
      doc,
      ready.map((it) => ({
        sheetId: it.target === NEW ? null : it.target,
        name: it.newName.trim(),
        className: it.newClass.trim(),
        answers: it.answers,
      })),
    );
    onChange(next);
    const keys = new Set(ready.map((it) => it.key));
    setItems((list) => list.filter((it) => !keys.has(it.key)));
    setSaved(ready.length);
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ScanLine className="size-5 text-primary" aria-hidden />
            {t("ljk.scanTitle")}
          </CardTitle>
          <CardDescription>{t("ljk.scanDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          {!usable ? (
            <Alert variant="destructive">
              <TriangleAlert />
              <AlertDescription>
                {questionCount === 0
                  ? t("ljk.noQuestions")
                  : t("ljk.tooManyQuestions", { max: MAX_SHEET_QUESTIONS })}
              </AlertDescription>
            </Alert>
          ) : (
            <>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
                className={cn(
                  "flex min-h-44 flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-8 py-8 text-center outline-none transition-colors",
                  "focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  dragging
                    ? "border-primary bg-primary/10"
                    : "border-border hover:border-primary/60 hover:bg-primary/5",
                )}
              >
                <input
                  ref={fileRef}
                  type="file"
                  multiple
                  accept="image/*,.pdf,application/pdf"
                  className="sr-only"
                  tabIndex={-1}
                  aria-label={t("ljk.pickFiles")}
                  onChange={(e) => {
                    if (e.target.files) addFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
                <span className="flex size-12 items-center justify-center rounded-full bg-brand-gradient text-white shadow-md">
                  <ImageUp className="size-6" aria-hidden />
                </span>
                <span className="flex flex-col gap-1">
                  <span className="font-semibold text-base">{t("ljk.dropTitle")}</span>
                  <span className="text-muted-foreground text-sm">{t("ljk.dropHint")}</span>
                </span>
              </button>

              <div className="flex flex-wrap items-end gap-4">
                <Button
                  variant="outline"
                  className="h-11"
                  onClick={() => setCamera((c) => !c)}
                  aria-pressed={camera}
                >
                  {camera ? <CameraOff /> : <Camera />}
                  {camera ? t("ljk.cameraClose") : t("ljk.cameraOpen")}
                </Button>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor={classId} className="font-medium text-sm">
                    {t("ljk.blankClass")}
                  </label>
                  <Input
                    id={classId}
                    list={classListId}
                    className="h-11 w-48"
                    value={blankClass}
                    placeholder={t("ljk.blankClassPlaceholder")}
                    onChange={(e) => setBlankClass(e.target.value)}
                  />
                  <datalist id={classListId}>
                    {classes.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
                <p className="max-w-sm text-muted-foreground text-sm">{t("ljk.blankClassHint")}</p>
              </div>

              {camera && <CameraPanel onCapture={capture} />}
            </>
          )}
          <AnimatePresence>
            {saved !== null && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
              >
                <Alert>
                  <CircleCheck className="text-green-600" />
                  <AlertDescription className="flex flex-wrap items-center gap-3">
                    {t("ljk.savedCount", { count: saved })}
                    <Button variant="outline" className="h-9" onClick={onSaved}>
                      {t("ljk.seeAnswers")}
                    </Button>
                  </AlertDescription>
                </Alert>
              </motion.div>
            )}
          </AnimatePresence>
        </CardContent>
      </Card>

      <AiPhotoCard
        settings={aiSettings}
        onSettingsChange={changeAiSettings}
        onFiles={addAiFiles}
        disabled={questionCount === 0 ? t("ljk.noQuestions") : null}
      />

      {items.length > 0 && (
        <Card>
          <CardHeader className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-1.5">
              <CardTitle>{t("ljk.reviewTitle")}</CardTitle>
              <CardDescription>
                {reading
                  ? t("ljk.readingProgress", {
                      done: items.length - items.filter((i) => i.status === "reading").length,
                      total: items.length,
                    })
                  : t("ljk.reviewDescription")}
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className="h-11" onClick={() => setItems(() => [])}>
                <Trash2 />
                {t("ljk.clear")}
              </Button>
              <Button className="h-11" onClick={save} disabled={ready.length === 0 || reading}>
                <CircleCheck />
                {t("ljk.save", { count: ready.length })}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {items.map((item) => (
              <ScanRow
                key={item.key}
                item={item}
                doc={doc}
                items={items}
                onChange={(patch) => update(item.key, patch)}
                onRemove={() => setItems((list) => list.filter((it) => it.key !== item.key))}
                onRetry={() => retry(item)}
              />
            ))}
          </CardContent>
        </Card>
      )}
    </>
  );
}

function CameraPanel({ onCapture }: { onCapture: (video: HTMLVideoElement) => void }) {
  const { t } = useTranslation();
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"starting" | "on" | "denied">("starting");
  const [flash, setFlash] = useState(0);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;
    navigator.mediaDevices
      ?.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      })
      .then((s) => {
        if (cancelled) {
          for (const track of s.getTracks()) track.stop();
          return;
        }
        stream = s;
        if (video.current) {
          video.current.srcObject = s;
          void video.current.play();
        }
        setState("on");
      })
      .catch(() => setState("denied"));
    if (!navigator.mediaDevices) setState("denied");
    return () => {
      cancelled = true;
      for (const track of stream?.getTracks() ?? []) track.stop();
    };
  }, []);

  if (state === "denied") {
    return (
      <Alert variant="destructive">
        <CameraOff />
        <AlertDescription>{t("ljk.cameraDenied")}</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border p-4">
      <div className="relative mx-auto w-full max-w-xl overflow-hidden rounded-md bg-black">
        <video ref={video} playsInline muted className="aspect-video w-full object-contain" />
        <AnimatePresence>
          {flash > 0 && (
            <motion.div
              key={flash}
              className="absolute inset-0 bg-white"
              initial={{ opacity: 0.7 }}
              animate={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
            />
          )}
        </AnimatePresence>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          size="lg"
          className="h-11"
          disabled={state !== "on"}
          onClick={() => {
            if (video.current) {
              onCapture(video.current);
              setFlash((f) => f + 1);
            }
          }}
        >
          <Camera />
          {t("ljk.capture")}
        </Button>
        <p className="text-muted-foreground text-sm">{t("ljk.cameraHint")}</p>
      </div>
    </div>
  );
}

function ScanRow({
  item,
  doc,
  items,
  onChange,
  onRemove,
  onRetry,
}: {
  item: ScanItem;
  doc: ExamDocument;
  items: ScanItem[];
  onChange: (patch: Partial<ScanItem>) => void;
  onRemove: () => void;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  const [large, setLarge] = useState(false);
  const [grid, setGrid] = useState(false);
  const nameId = useId();
  const classId = useId();

  const target = item.target;
  const sheet = doc.sheets.find((s) => s.id === target);
  const duplicate =
    target !== NONE &&
    target !== NEW &&
    items.some(
      (other) => other.key !== item.key && other.status === "read" && other.target === target,
    );
  const flagged = useMemo(
    () => item.flags.flatMap((f, i) => (f === "ok" ? [] : [{ q: i + 1, f }])),
    [item.flags],
  );
  const students = doc.sheets.filter((s) => s.name.trim() !== "");

  if (item.status !== "read") {
    return (
      <div className="flex items-center gap-3 rounded-lg border p-3">
        {item.status === "reading" ? (
          <LoaderCircle className="size-5 animate-spin text-muted-foreground" aria-hidden />
        ) : (
          <TriangleAlert className="size-5 text-destructive" aria-hidden />
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-medium text-sm">{item.label}</span>
          <span
            className={cn(
              "text-sm",
              item.status === "failed" ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {item.status === "reading"
              ? item.source === "ai" && item.provider
                ? t("ai.reading", { provider: PROVIDERS[item.provider].label })
                : t("ljk.reading")
              : t(item.failure ?? "ljk.failure.unreadable")}
          </span>
          {item.failureDetail && (
            <span className="line-clamp-2 text-muted-foreground text-xs">{item.failureDetail}</span>
          )}
        </div>
        {item.status === "failed" && item.photo && (
          <Button variant="outline" className="h-11" onClick={onRetry}>
            <RotateCw />
            {t("ai.retry")}
          </Button>
        )}
        {item.status === "failed" && (
          <Button
            variant="ghost"
            size="icon"
            className="size-11"
            onClick={onRemove}
            aria-label={t("ljk.remove", { label: item.label })}
          >
            <Trash2 />
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 rounded-lg border p-4 md:flex-row">
      <button
        type="button"
        onClick={() => setLarge((l) => !l)}
        aria-label={large ? t("ljk.previewSmaller") : t("ljk.previewLarger")}
        className={cn(
          "relative shrink-0 self-start overflow-hidden rounded-md border bg-white outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
          large ? "w-full md:w-[28rem]" : "w-40",
        )}
      >
        {item.previewUrl && <img src={item.previewUrl} alt="" className="block w-full" />}
        {item.source === "omr" && (
          <ReadingOverlay
            answers={item.answers}
            flags={item.flags}
            optionCount={doc.rules.optionCount}
          />
        )}
      </button>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="truncate font-medium text-sm">{item.label}</span>
          {item.source === "ai" && item.provider && (
            <Badge variant="secondary">
              <Sparkles className="size-3" aria-hidden />
              {t("ai.readBy", { provider: PROVIDERS[item.provider].label })}
            </Badge>
          )}
          {item.match?.kind === "student" && (
            <Badge variant="success">
              {t(
                item.match.via === "code"
                  ? "ljk.matchedCode"
                  : item.match.via === "name"
                    ? "ai.matchedName"
                    : "ljk.matchedAbsen",
              )}
            </Badge>
          )}
          {item.absen != null && (
            <Badge variant="secondary">{t("ljk.absenBadge", { n: pad2(item.absen) })}</Badge>
          )}
          {item.match?.kind === "otherExam" && (
            <Badge variant="destructive">{t("ljk.otherExam")}</Badge>
          )}
          {item.match?.kind === "unknownCode" && (
            <Badge variant="warning">{t("ljk.unknownCode")}</Badge>
          )}
          {duplicate && <Badge variant="destructive">{t("ljk.duplicate")}</Badge>}
          {sheet && hasAnswers(sheet) && <Badge variant="warning">{t("ljk.overwrite")}</Badge>}
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1.5">
            <span className="font-medium text-sm">{t("ljk.student")}</span>
            <Select value={target} onValueChange={(v) => onChange({ target: v })}>
              <SelectTrigger
                className="h-11 w-60"
                aria-label={t("ljk.studentFor", { label: item.label })}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>{t("ljk.chooseStudent")}</SelectItem>
                <SelectItem value={NEW}>{t("ljk.newStudent")}</SelectItem>
                {students.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.className ? `${s.name} · ${s.className}` : s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {target === NEW && (
            <>
              <div className="flex flex-col gap-1.5">
                <label htmlFor={nameId} className="font-medium text-sm">
                  {t("ljk.newName")}
                </label>
                <Input
                  id={nameId}
                  className="h-11 w-48"
                  value={item.newName}
                  onChange={(e) => onChange({ newName: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor={classId} className="font-medium text-sm">
                  {t("ljk.newClass")}
                </label>
                <Input
                  id={classId}
                  className="h-11 w-32"
                  value={item.newClass}
                  onChange={(e) => onChange({ newClass: e.target.value })}
                />
              </div>
            </>
          )}
        </div>

        {item.source === "ai" && (
          <p className="text-muted-foreground text-sm">
            {item.readName ? t("ai.readName", { name: item.readName }) : t("ai.noName")}{" "}
            {t("ai.checkAll")}
          </p>
        )}
        <AnswerStringInput
          answers={item.answers}
          onChange={(answers) => onChange({ answers })}
          aria-label={t("ljk.answersFor", { label: item.label })}
        />

        {flagged.length > 0 ? (
          <p className="text-amber-700 text-sm dark:text-amber-400">
            {t("ljk.checkQuestions", {
              list: flagged.map(({ q, f }) => `${q} (${t(`ljk.flag.${f}`)})`).join(", "),
            })}
          </p>
        ) : (
          <p className="text-muted-foreground text-sm">{t("ljk.allClear")}</p>
        )}

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            className="h-11"
            onClick={() => setGrid((g) => !g)}
            aria-pressed={grid}
          >
            {grid ? t("ljk.hideGrid") : t("ljk.showGrid")}
          </Button>
          <Button variant="ghost" className="h-11" onClick={onRemove}>
            <Trash2 />
            {t("ljk.discard")}
          </Button>
        </div>
        {grid && (
          <AnswerGrid
            answers={item.answers}
            onChange={(answers) => onChange({ answers })}
            label={(q) => t("ljk.questionAnswer", { q })}
            highlight={(i, value) =>
              item.flags[i] && item.flags[i] !== "ok"
                ? "missing"
                : value !== "" && !isOption(value)
                  ? "invalid"
                  : null
            }
          />
        )}
      </div>
    </div>
  );
}

/** Marks the read answers on the straightened preview, and outlines questions to check. */
function ReadingOverlay({
  answers,
  flags,
  optionCount,
}: {
  answers: string[];
  flags: (MarkFlag | AnswerFlag)[];
  optionCount: 4 | 5;
}) {
  const r = ANSWERS.diameter / 2 + 0.6;
  return (
    <svg
      viewBox={`0 0 ${PAGE.width} ${PAGE.height}`}
      className="pointer-events-none absolute inset-0 size-full"
      aria-hidden
    >
      {answers.map((a, i) => {
        const q = i + 1;
        const flag = flags[i];
        const first = bubbleCenter(q, 0);
        const last = bubbleCenter(q, optionCount - 1);
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: the position is the question number.
          <g key={i}>
            {flag && flag !== "ok" && (
              <rect
                x={first.x - r - 0.8}
                y={first.y - r - 0.8}
                width={last.x - first.x + 2 * r + 1.6}
                height={2 * r + 1.6}
                rx={1.5}
                fill="none"
                stroke="#F59E0B"
                strokeWidth={0.9}
              />
            )}
            {[...a].map((letter) => {
              const o = "ABCDE".indexOf(letter);
              if (o < 0) return null;
              const c = bubbleCenter(q, o);
              return (
                <circle
                  key={letter}
                  cx={c.x}
                  cy={c.y}
                  r={r}
                  fill="none"
                  stroke={a.length > 1 ? "#DC2626" : "#16A34A"}
                  strokeWidth={0.8}
                />
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}
