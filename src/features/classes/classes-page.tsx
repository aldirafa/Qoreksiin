import {
  ArrowLeft,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  History,
  ListOrdered,
  Plus,
  Trash2,
  TriangleAlert,
  Users,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { CheckboxField } from "@/components/checkbox-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { newId } from "@/features/exams/document";
import { examStore } from "@/features/exams/store";
import { ImportError } from "@/features/import/workbook";
import { FILE_TYPES, saveFile } from "@/lib/save-file";
import { cn } from "@/lib/utils";
import type { ExamSummary } from "@/types/exam";
import type { ClassRoster, RosterSummary } from "@/types/roster";
import {
  createRoster,
  duplicateAbsen,
  fillAbsen,
  MAX_ABSEN,
  mergeStudents,
  type NewStudent,
  nameKey,
  parseAbsen,
  parsePastedStudents,
  rostersFromExam,
  sortStudents,
} from "./roster";
import { buildRosterTemplate, parseRosterWorkbook } from "./roster-workbook";
import { rosterStore } from "./store";

/** Classes read from a workbook or an old exam, waiting for the teacher to save them. */
interface Candidate {
  key: string;
  name: string;
  students: NewStudent[];
  include: boolean;
}

const textareaClass =
  "min-h-32 w-full rounded-md border border-input bg-transparent px-3 py-2 text-base shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm dark:bg-input/30";

/** The teacher's saved class lists: create, import, edit and delete them. */
export function ClassesPage() {
  const { t } = useTranslation();
  const [classes, setClasses] = useState<RosterSummary[]>([]);
  const [editing, setEditing] = useState<ClassRoster | null>(null);

  const refresh = useCallback(async () => {
    try {
      setClasses(await rosterStore().list());
    } catch {
      setClasses([]);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const open = async (id: string) => {
    const roster = await rosterStore().get(id);
    if (roster) setEditing(roster);
  };

  const create = async (name: string) => {
    const roster = createRoster(name);
    await rosterStore().save(roster);
    setEditing(roster);
  };

  /** Saves candidates; a class with the same name as a saved one gets the new students added. */
  const saveCandidates = async (candidates: Candidate[]) => {
    const store = rosterStore();
    const saved = await store.all();
    for (const c of candidates) {
      const existing = saved.find((r) => nameKey(r.name) === nameKey(c.name));
      if (existing) {
        await store.save({
          ...existing,
          students: mergeStudents(existing.students, c.students),
          updatedAt: new Date().toISOString(),
        });
      } else {
        await store.save(createRoster(c.name, sortStudents(c.students)));
      }
    }
    await refresh();
  };

  const remove = async (id: string) => {
    await rosterStore().remove(id);
    await refresh();
  };

  const close = () => {
    setEditing(null);
    void refresh();
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="font-semibold text-2xl tracking-tight">{t("classes.title")}</h2>
        <p className="text-muted-foreground">{t("classes.subtitle")}</p>
      </div>

      <AnimatePresence mode="wait">
        {editing ? (
          <motion.div
            key={editing.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <RosterEditor initial={editing} onClose={close} />
          </motion.div>
        ) : (
          <motion.div
            key="list"
            className="flex flex-col gap-6"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <AddClassCard
              savedNames={classes.map((c) => c.name)}
              onCreate={create}
              onSave={saveCandidates}
            />
            <SavedClasses classes={classes} onOpen={open} onRemove={remove} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ----------------------------------------------------------------- adding classes

type Source = "new" | "excel" | "exam";

function AddClassCard({
  savedNames,
  onCreate,
  onSave,
}: {
  savedNames: string[];
  onCreate: (name: string) => Promise<void>;
  onSave: (candidates: Candidate[]) => Promise<void>;
}) {
  const { t } = useTranslation();
  const [source, setSource] = useState<Source>("new");
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [savedCount, setSavedCount] = useState<number | null>(null);

  const offer = (list: { name: string; students: NewStudent[] }[]) => {
    setSavedCount(null);
    setCandidates(
      list.map((c, i) => ({ key: `${i}-${c.name}`, ...c, include: c.students.length > 0 })),
    );
  };

  const save = async () => {
    if (!candidates) return;
    const chosen = candidates.filter((c) => c.include && c.name.trim());
    await onSave(chosen.map((c) => ({ ...c, name: c.name.trim() })));
    setCandidates(null);
    setSavedCount(chosen.length);
  };

  const tabs: { id: Source; icon: typeof Plus; label: string }[] = [
    { id: "new", icon: Plus, label: t("classes.add.new") },
    { id: "excel", icon: FileSpreadsheet, label: t("classes.add.excel") },
    { id: "exam", icon: History, label: t("classes.add.exam") },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("classes.add.title")}</CardTitle>
        <CardDescription>{t("classes.add.description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div role="tablist" className="grid gap-2 sm:grid-cols-3">
          {tabs.map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={source === id}
              onClick={() => {
                setSource(id);
                setCandidates(null);
                setSavedCount(null);
              }}
              className={cn(
                "flex min-h-12 items-center gap-2 rounded-lg border px-3 text-left text-sm transition-colors hover:bg-accent",
                source === id && "border-primary bg-primary/10 font-medium text-primary",
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              {label}
            </button>
          ))}
        </div>

        {source === "new" && <NewClassForm onCreate={onCreate} />}
        {source === "excel" && !candidates && <ExcelImport onRead={offer} />}
        {source === "exam" && !candidates && <ExamImport onRead={offer} />}

        {candidates && (
          <CandidateList
            candidates={candidates}
            savedNames={savedNames}
            onChange={setCandidates}
            onSave={save}
            onCancel={() => setCandidates(null)}
          />
        )}
        {savedCount !== null && (
          <p role="status" className="text-emerald-700 text-sm dark:text-emerald-400">
            {t("classes.add.saved", { count: savedCount })}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function NewClassForm({ onCreate }: { onCreate: (name: string) => Promise<void> }) {
  const { t } = useTranslation();
  const id = useId();
  const [name, setName] = useState("");
  const submit = () => {
    if (name.trim()) void onCreate(name);
  };
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="flex min-w-48 flex-1 flex-col gap-1.5">
        <label htmlFor={id} className="font-medium text-sm">
          {t("classes.name")}
        </label>
        <Input
          id={id}
          className="h-11"
          value={name}
          placeholder={t("classes.namePlaceholder")}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
        />
      </div>
      <Button size="lg" className="h-11" disabled={!name.trim()} onClick={submit}>
        <Plus />
        {t("classes.add.create")}
      </Button>
    </div>
  );
}

function ExcelImport({
  onRead,
}: {
  onRead: (list: { name: string; students: NewStudent[] }[]) => void;
}) {
  const { t } = useTranslation();
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const read = async (file: File) => {
    setError(null);
    setBusy(true);
    try {
      onRead(await parseRosterWorkbook(file));
    } catch (e) {
      setError(
        e instanceof ImportError
          ? t(`import.errors.${e.code}`, e.params)
          : t("import.errors.unreadable"),
      );
    } finally {
      setBusy(false);
    }
  };

  const template = async () => {
    const bytes = await buildRosterTemplate({
      absen: t("classes.template.absen"),
      name: t("template.name"),
      className: t("template.className"),
      sheetName: t("classes.template.sheetName"),
      exampleStudent: t("template.exampleStudent"),
      exampleClass: t("template.exampleClass"),
    });
    await saveFile(bytes, t("classes.template.fileName"), FILE_TYPES.xlsx);
  };

  return (
    <div className="flex flex-col gap-3 rounded-lg bg-muted/50 p-4">
      <p className="text-sm">{t("classes.add.excelHint")}</p>
      <input
        ref={fileRef}
        type="file"
        accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        className="sr-only"
        tabIndex={-1}
        aria-label={t("classes.add.chooseExcel")}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void read(file);
          e.target.value = "";
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button size="lg" className="h-11" disabled={busy} onClick={() => fileRef.current?.click()}>
          <FileSpreadsheet />
          {t("classes.add.chooseExcel")}
        </Button>
        <Button size="lg" variant="outline" className="h-11" onClick={() => void template()}>
          <Download />
          {t("classes.template.download")}
        </Button>
      </div>
      {error && (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}

function ExamImport({
  onRead,
}: {
  onRead: (list: { name: string; students: NewStudent[] }[]) => void;
}) {
  const { t } = useTranslation();
  const [exams, setExams] = useState<ExamSummary[] | null>(null);
  const [chosen, setChosen] = useState("");
  const [empty, setEmpty] = useState(false);

  useEffect(() => {
    examStore()
      .list()
      .then((list) => setExams(list.filter((e) => e.studentCount > 0)))
      .catch(() => setExams([]));
  }, []);

  const read = async () => {
    const doc = await examStore().get(chosen);
    if (!doc) return;
    const list = rostersFromExam(doc);
    setEmpty(list.length === 0);
    if (list.length > 0) onRead(list);
  };

  if (exams === null) return null;
  if (exams.length === 0) {
    return (
      <p className="rounded-lg bg-muted/50 p-4 text-muted-foreground text-sm">
        {t("classes.add.noExams")}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-3 rounded-lg bg-muted/50 p-4">
      <p className="text-sm">{t("classes.add.examHint")}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={chosen} onValueChange={setChosen}>
          <SelectTrigger
            className="h-11 min-w-64 flex-1 bg-background"
            aria-label={t("classes.add.chooseExam")}
          >
            <SelectValue placeholder={t("classes.add.chooseExam")} />
          </SelectTrigger>
          <SelectContent>
            {exams.map((e) => (
              <SelectItem key={e.id} value={e.id}>
                {e.title.trim() || t("exams.untitled")}
                {e.classNames.length > 0 && ` · ${e.classNames.join(", ")}`}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button size="lg" className="h-11" disabled={!chosen} onClick={() => void read()}>
          <Users />
          {t("classes.add.takeStudents")}
        </Button>
      </div>
      {empty && <p className="text-muted-foreground text-sm">{t("classes.add.examEmpty")}</p>}
    </div>
  );
}

function CandidateList({
  candidates,
  savedNames,
  onChange,
  onSave,
  onCancel,
}: {
  candidates: Candidate[];
  savedNames: string[];
  onChange: (list: Candidate[]) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const saved = new Set(savedNames.map(nameKey));
  const set = (key: string, patch: Partial<Candidate>) =>
    onChange(candidates.map((c) => (c.key === key ? { ...c, ...patch } : c)));
  const chosen = candidates.filter((c) => c.include);
  const ready = chosen.length > 0 && chosen.every((c) => c.name.trim());

  return (
    <div className="flex flex-col gap-3">
      <p className="font-medium text-sm">{t("classes.add.found", { count: candidates.length })}</p>
      <ul className="flex flex-col gap-2">
        {candidates.map((c) => {
          const merges = c.name.trim() !== "" && saved.has(nameKey(c.name));
          return (
            <li key={c.key} className="flex flex-wrap items-center gap-3 rounded-lg border p-3">
              <input
                type="checkbox"
                className="size-5 accent-primary"
                checked={c.include}
                aria-label={t("classes.add.include", { name: c.name || "—" })}
                onChange={(e) => set(c.key, { include: e.target.checked })}
              />
              <Input
                className="h-11 w-40"
                value={c.name}
                placeholder={t("classes.namePlaceholder")}
                aria-label={t("classes.name")}
                aria-invalid={c.include && !c.name.trim()}
                onChange={(e) => set(c.key, { name: e.target.value })}
              />
              <span className="flex min-w-0 flex-1 flex-col text-sm">
                <span>{t("classes.studentCount", { count: c.students.length })}</span>
                <span className="truncate text-muted-foreground">
                  {c.students
                    .slice(0, 4)
                    .map((s) => s.name)
                    .join(", ")}
                  {c.students.length > 4 && ", …"}
                </span>
              </span>
              {merges && (
                <span className="text-muted-foreground text-xs">{t("classes.add.merges")}</span>
              )}
            </li>
          );
        })}
      </ul>
      {chosen.some((c) => !c.name.trim()) && (
        <p className="text-destructive text-sm">{t("classes.add.nameNeeded")}</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="lg" className="h-11" disabled={!ready} onClick={onSave}>
          {t("classes.add.saveClasses", { count: chosen.length })}
        </Button>
        <Button size="lg" variant="ghost" className="h-11" onClick={onCancel}>
          {t("exams.cancel")}
        </Button>
      </div>
    </div>
  );
}

// ----------------------------------------------------------------- saved list

function SavedClasses({
  classes,
  onOpen,
  onRemove,
}: {
  classes: RosterSummary[];
  onOpen: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState<string | null>(null);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("classes.savedTitle")}</CardTitle>
        <CardDescription>{t("classes.savedDescription")}</CardDescription>
      </CardHeader>
      <CardContent>
        {classes.length === 0 ? (
          <p className="rounded-lg bg-muted/50 p-4 text-muted-foreground text-sm">
            {t("classes.savedEmpty")}
          </p>
        ) : (
          <ul className="flex flex-col divide-y">
            {classes.map((c) => {
              const name = c.name.trim() || t("classes.unnamed");
              return (
                <li key={c.id} className="flex flex-wrap items-center gap-2 py-2">
                  <button
                    type="button"
                    onClick={() => onOpen(c.id)}
                    className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-md px-2 text-left outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <Users className="size-5 shrink-0 text-primary" aria-hidden />
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-medium">{name}</span>
                      <span className="truncate text-muted-foreground text-sm">
                        {t("classes.studentCount", { count: c.studentCount })}
                      </span>
                    </span>
                  </button>
                  {confirming === c.id ? (
                    <div className="flex items-center gap-2">
                      <Button
                        variant="destructive"
                        className="h-11"
                        onClick={() => {
                          setConfirming(null);
                          onRemove(c.id);
                        }}
                      >
                        {t("classes.confirmRemove")}
                      </Button>
                      <Button variant="ghost" className="h-11" onClick={() => setConfirming(null)}>
                        {t("exams.cancel")}
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-11 text-muted-foreground hover:text-destructive"
                      aria-label={t("classes.removeNamed", { name })}
                      title={t("classes.remove")}
                      onClick={() => setConfirming(c.id)}
                    >
                      <Trash2 />
                    </Button>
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

// ----------------------------------------------------------------- editor

/** Edits one class. Changes are saved as they are made. */
function RosterEditor({ initial, onClose }: { initial: ClassRoster; onClose: () => void }) {
  const { t } = useTranslation();
  const nameId = useId();
  const pasteId = useId();
  const [roster, setRoster] = useState(initial);
  const [paste, setPaste] = useState("");
  const [showPaste, setShowPaste] = useState(initial.students.length === 0);
  const [focusId, setFocusId] = useState<string | null>(null);
  const nameRefs = useRef(new Map<string, HTMLInputElement>());
  const pending = useRef<ClassRoster | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const next = pending.current;
    pending.current = null;
    if (!next) return;
    // Rows left without a name are not kept.
    await rosterStore().save({ ...next, students: next.students.filter((s) => s.name.trim()) });
  }, []);

  useEffect(() => () => void flush(), [flush]);

  useEffect(() => {
    if (!focusId) return;
    nameRefs.current.get(focusId)?.focus();
    setFocusId(null);
  }, [focusId]);

  const update = (next: ClassRoster) => {
    const stamped = { ...next, updatedAt: new Date().toISOString() };
    setRoster(stamped);
    pending.current = stamped;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 400);
  };

  const setStudents = (students: ClassRoster["students"]) => update({ ...roster, students });

  const addRow = () => {
    const highest = Math.max(0, ...roster.students.map((s) => s.absen ?? 0));
    const row = {
      id: newId(),
      absen: highest < MAX_ABSEN ? highest + 1 : null,
      name: "",
    };
    setStudents([...roster.students, row]);
    setFocusId(row.id);
  };

  const addPasted = () => {
    const incoming = parsePastedStudents(paste);
    if (incoming.length === 0) return;
    setStudents(mergeStudents(roster.students, incoming));
    setPaste("");
    setShowPaste(false);
  };

  const duplicates = duplicateAbsen(roster.students.filter((s) => s.name.trim()));
  const missingAbsen = roster.students.some((s) => s.name.trim() && s.absen === null);
  const named = roster.students.filter((s) => s.name.trim()).length;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Button
          variant="ghost"
          className="h-11"
          onClick={() => {
            void flush().then(onClose);
          }}
        >
          <ArrowLeft />
          {t("classes.back")}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("classes.editTitle")}</CardTitle>
          <CardDescription>{t("classes.editDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="flex max-w-xs flex-col gap-1.5">
            <label htmlFor={nameId} className="font-medium text-sm">
              {t("classes.name")}
            </label>
            <Input
              id={nameId}
              className="h-11"
              value={roster.name}
              placeholder={t("classes.namePlaceholder")}
              onChange={(e) => update({ ...roster, name: e.target.value })}
            />
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium text-sm">{t("classes.studentCount", { count: named })}</p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  className="h-11"
                  onClick={() => setShowPaste((v) => !v)}
                  aria-expanded={showPaste}
                >
                  <ClipboardPaste />
                  {t("classes.paste.open")}
                </Button>
                <Button
                  variant="outline"
                  className="h-11"
                  disabled={roster.students.length < 2 && !missingAbsen}
                  onClick={() => setStudents(sortStudents(fillAbsen(roster.students)))}
                  title={t("classes.sortHint")}
                >
                  <ListOrdered />
                  {t("classes.sort")}
                </Button>
              </div>
            </div>

            <AnimatePresence initial={false}>
              {showPaste && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="flex flex-col gap-2 rounded-lg bg-muted/50 p-4">
                    <label htmlFor={pasteId} className="text-sm">
                      {t("classes.paste.hint")}
                    </label>
                    <textarea
                      id={pasteId}
                      className={cn(textareaClass, "bg-background")}
                      value={paste}
                      placeholder={t("classes.paste.placeholder")}
                      onChange={(e) => setPaste(e.target.value)}
                    />
                    <Button
                      className="h-11 self-start"
                      disabled={parsePastedStudents(paste).length === 0}
                      onClick={addPasted}
                    >
                      <Plus />
                      {t("classes.paste.add", { count: parsePastedStudents(paste).length })}
                    </Button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {duplicates.length > 0 && (
              <Alert>
                <TriangleAlert />
                <AlertDescription>
                  {t("classes.duplicateAbsen", { numbers: duplicates.join(", ") })}
                </AlertDescription>
              </Alert>
            )}

            {roster.students.length > 0 && (
              <ol className="flex flex-col gap-2">
                {roster.students.map((s) => (
                  <li key={s.id} className="flex items-center gap-2">
                    <AbsenInput
                      value={s.absen}
                      label={t("classes.absenOf", { name: s.name || "—" })}
                      invalid={s.absen !== null && duplicates.includes(s.absen)}
                      onChange={(absen) =>
                        setStudents(
                          roster.students.map((x) => (x.id === s.id ? { ...x, absen } : x)),
                        )
                      }
                    />
                    <Input
                      ref={(el) => {
                        if (el) nameRefs.current.set(s.id, el);
                        else nameRefs.current.delete(s.id);
                      }}
                      className="h-11 flex-1"
                      value={s.name}
                      placeholder={t("classes.studentName")}
                      aria-label={t("classes.studentNameOf", { n: s.absen ?? "—" })}
                      onChange={(e) =>
                        setStudents(
                          roster.students.map((x) =>
                            x.id === s.id ? { ...x, name: e.target.value } : x,
                          ),
                        )
                      }
                      onKeyDown={(e) => {
                        if (e.key !== "Enter") return;
                        const i = roster.students.findIndex((x) => x.id === s.id);
                        const following = roster.students[i + 1];
                        if (following) setFocusId(following.id);
                        else addRow();
                      }}
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-11 text-muted-foreground hover:text-destructive"
                      aria-label={t("classes.removeStudent", { name: s.name || "—" })}
                      onClick={() => setStudents(roster.students.filter((x) => x.id !== s.id))}
                    >
                      <Trash2 />
                    </Button>
                  </li>
                ))}
              </ol>
            )}

            <Button variant="outline" size="lg" className="h-11 self-start" onClick={addRow}>
              <Plus />
              {t("classes.addStudent")}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function AbsenInput({
  value,
  label,
  invalid,
  onChange,
}: {
  value: number | null;
  label: string;
  invalid: boolean;
  onChange: (value: number | null) => void;
}) {
  const [text, setText] = useState(value === null ? "" : String(value));
  useEffect(() => {
    setText((t) => (parseAbsen(t) === value ? t : value === null ? "" : String(value)));
  }, [value]);
  const bad = text.trim() !== "" && parseAbsen(text) === null;
  return (
    <Input
      className="h-11 w-16 text-center tabular-nums"
      inputMode="numeric"
      value={text}
      placeholder="—"
      aria-label={label}
      aria-invalid={bad || invalid}
      onChange={(e) => {
        setText(e.target.value);
        const n = parseAbsen(e.target.value);
        if (n !== null || e.target.value.trim() === "") onChange(n);
      }}
    />
  );
}

// ----------------------------------------------------------------- picking classes for an exam

/** Checkboxes to choose saved classes, e.g. to fill an exam's student list. */
export function RosterChecklist({
  rosters,
  chosen,
  onChange,
}: {
  rosters: ClassRoster[];
  chosen: string[];
  onChange: (ids: string[]) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="grid gap-x-4 sm:grid-cols-2">
      {rosters.map((r) => (
        <CheckboxField
          key={r.id}
          label={r.name.trim() || t("classes.unnamed")}
          description={t("classes.studentCount", {
            count: r.students.filter((s) => s.name.trim()).length,
          })}
          checked={chosen.includes(r.id)}
          onChange={(e) =>
            onChange(e.target.checked ? [...chosen, r.id] : chosen.filter((id) => id !== r.id))
          }
        />
      ))}
    </div>
  );
}

/** Saved classes, loaded once; empty while loading or outside a store. */
export function useSavedRosters(): ClassRoster[] {
  const [rosters, setRosters] = useState<ClassRoster[]>([]);
  useEffect(() => {
    let live = true;
    rosterStore()
      .all()
      .then((list) => {
        if (live) setRosters(list);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return rosters;
}
