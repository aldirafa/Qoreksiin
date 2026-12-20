import { ArrowLeft, ClipboardPaste, Plus, Target, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { newId } from "@/features/exams/document";
import { cn } from "@/lib/utils";
import type { LearningObjective, ObjectiveBank } from "@/types/objectives";
import { bankStore, bankTitle, createBank, filledObjectives } from "./bank";
import { parsePastedObjectives } from "./objectives";

export const textareaClass =
  "min-h-32 w-full rounded-md border border-input bg-background px-3 py-2 text-base shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm dark:bg-input/30";

/** Saved learning objectives per subject (bank TP), to reuse in exams. */
export function BanksPage() {
  const { t } = useTranslation();
  const [banks, setBanks] = useState<ObjectiveBank[]>([]);
  const [editing, setEditing] = useState<ObjectiveBank | null>(null);

  const refresh = useCallback(async () => {
    try {
      setBanks(await bankStore().all());
    } catch {
      setBanks([]);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const create = async (subject: string, label: string) => {
    const bank = createBank(subject, label);
    await bankStore().save(bank);
    setEditing(bank);
  };

  const remove = async (id: string) => {
    await bankStore().remove(id);
    await refresh();
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="font-semibold text-2xl tracking-tight">{t("banks.title")}</h2>
        <p className="text-muted-foreground">{t("banks.subtitle")}</p>
      </div>
      <AnimatePresence mode="wait">
        {editing ? (
          <motion.div
            key={editing.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <BankEditor
              initial={editing}
              onClose={() => {
                setEditing(null);
                void refresh();
              }}
            />
          </motion.div>
        ) : (
          <motion.div
            key="list"
            className="flex flex-col gap-6"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <NewBankCard onCreate={create} />
            <SavedBanks banks={banks} onOpen={setEditing} onRemove={remove} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function NewBankCard({ onCreate }: { onCreate: (subject: string, label: string) => void }) {
  const { t } = useTranslation();
  const subjectId = useId();
  const labelId = useId();
  const [subject, setSubject] = useState("");
  const [label, setLabel] = useState("");
  const submit = () => {
    if (subject.trim()) onCreate(subject, label);
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("banks.newTitle")}</CardTitle>
        <CardDescription>{t("banks.newDescription")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-40 flex-1 flex-col gap-1.5">
          <label htmlFor={subjectId} className="font-medium text-sm">
            {t("banks.subject")}
          </label>
          <Input
            id={subjectId}
            className="h-11"
            value={subject}
            placeholder={t("banks.subjectPlaceholder")}
            onChange={(e) => setSubject(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
          />
        </div>
        <div className="flex min-w-40 flex-1 flex-col gap-1.5">
          <label htmlFor={labelId} className="font-medium text-sm">
            {t("banks.label")}
          </label>
          <Input
            id={labelId}
            className="h-11"
            value={label}
            placeholder={t("banks.labelPlaceholder")}
            onChange={(e) => setLabel(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
          />
        </div>
        <Button size="lg" className="h-11" disabled={!subject.trim()} onClick={submit}>
          <Plus />
          {t("banks.create")}
        </Button>
      </CardContent>
    </Card>
  );
}

function SavedBanks({
  banks,
  onOpen,
  onRemove,
}: {
  banks: ObjectiveBank[];
  onOpen: (bank: ObjectiveBank) => void;
  onRemove: (id: string) => void;
}) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState<string | null>(null);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("banks.savedTitle")}</CardTitle>
        <CardDescription>{t("banks.savedDescription")}</CardDescription>
      </CardHeader>
      <CardContent>
        {banks.length === 0 ? (
          <p className="rounded-lg bg-muted/50 p-4 text-muted-foreground text-sm">
            {t("banks.savedEmpty")}
          </p>
        ) : (
          <ul className="flex flex-col divide-y">
            {banks.map((b) => {
              const title = bankTitle(b, t("banks.untitled"));
              return (
                <li key={b.id} className="flex flex-wrap items-center gap-2 py-2">
                  <button
                    type="button"
                    onClick={() => onOpen(b)}
                    className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-md px-2 text-left outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <Target className="size-5 shrink-0 text-primary" aria-hidden />
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-medium">{title}</span>
                      <span className="truncate text-muted-foreground text-sm">
                        {t("banks.objectiveCount", {
                          count: filledObjectives(b.objectives).length,
                        })}
                      </span>
                    </span>
                  </button>
                  {confirming === b.id ? (
                    <div className="flex items-center gap-2">
                      <Button
                        variant="destructive"
                        className="h-11"
                        onClick={() => {
                          setConfirming(null);
                          onRemove(b.id);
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
                      aria-label={t("banks.removeNamed", { name: title })}
                      title={t("banks.remove")}
                      onClick={() => setConfirming(b.id)}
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

/** Edits one bank. Changes are saved as they are made. */
function BankEditor({ initial, onClose }: { initial: ObjectiveBank; onClose: () => void }) {
  const { t } = useTranslation();
  const subjectId = useId();
  const labelId = useId();
  const [bank, setBank] = useState(initial);
  const pending = useRef<ObjectiveBank | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const next = pending.current;
    pending.current = null;
    if (next) await bankStore().save({ ...next, objectives: filledObjectives(next.objectives) });
  }, []);

  useEffect(() => () => void flush(), [flush]);

  const update = (next: ObjectiveBank) => {
    const stamped = { ...next, updatedAt: new Date().toISOString() };
    setBank(stamped);
    pending.current = stamped;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 400);
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Button variant="ghost" className="h-11" onClick={() => void flush().then(onClose)}>
          <ArrowLeft />
          {t("banks.back")}
        </Button>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>{t("banks.editTitle")}</CardTitle>
          <CardDescription>{t("banks.editDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={subjectId} className="font-medium text-sm">
                {t("banks.subject")}
              </label>
              <Input
                id={subjectId}
                className="h-11"
                value={bank.subject}
                onChange={(e) => update({ ...bank, subject: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={labelId} className="font-medium text-sm">
                {t("banks.label")}
              </label>
              <Input
                id={labelId}
                className="h-11"
                value={bank.label}
                placeholder={t("banks.labelPlaceholder")}
                onChange={(e) => update({ ...bank, label: e.target.value })}
              />
            </div>
          </div>
          <ObjectiveListEditor
            list={bank.objectives}
            onChange={(objectives) => update({ ...bank, objectives })}
          />
        </CardContent>
      </Card>
    </div>
  );
}

/** Rows of code and description, with a box to paste many at once. */
export function ObjectiveListEditor({
  list,
  onChange,
  extra,
  onRemove,
}: {
  list: LearningObjective[];
  onChange: (list: LearningObjective[]) => void;
  /** Rendered at the end of each row, e.g. the questions of an exam. */
  extra?: (objective: LearningObjective) => React.ReactNode;
  /** Defaults to dropping the row from the list. */
  onRemove?: (objective: LearningObjective) => void;
}) {
  const { t } = useTranslation();
  const pasteId = useId();
  // Open at first for an empty bank; in an exam, objectives usually come from a bank.
  const [showPaste, setShowPaste] = useState(list.length === 0 && !extra);
  const [paste, setPaste] = useState("");
  const [focusId, setFocusId] = useState<string | null>(null);
  const refs = useRef(new Map<string, HTMLInputElement>());

  useEffect(() => {
    if (!focusId) return;
    refs.current.get(focusId)?.focus();
    setFocusId(null);
  }, [focusId]);

  const pasted = parsePastedObjectives(paste);
  const addRow = () => {
    const row = { id: newId(), code: `TP ${list.length + 1}`, description: "" };
    onChange([...list, row]);
    setFocusId(row.id);
  };
  const set = (id: string, patch: Partial<LearningObjective>) =>
    onChange(list.map((o) => (o.id === id ? { ...o, ...patch } : o)));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium text-sm">{t("banks.objectiveCount", { count: list.length })}</p>
        <Button
          variant="outline"
          className="h-11"
          aria-expanded={showPaste}
          onClick={() => setShowPaste((v) => !v)}
        >
          <ClipboardPaste />
          {t("banks.paste.open")}
        </Button>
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
                {t("banks.paste.hint")}
              </label>
              <textarea
                id={pasteId}
                className={textareaClass}
                value={paste}
                placeholder={t("banks.paste.placeholder")}
                onChange={(e) => setPaste(e.target.value)}
              />
              <Button
                className="h-11 self-start"
                disabled={pasted.length === 0}
                onClick={() => {
                  const codes = new Set(list.map((o) => o.code.trim().toLowerCase()));
                  const added = pasted
                    .filter((o) => !codes.has(o.code.trim().toLowerCase()))
                    .map((o) => ({ id: newId(), ...o }));
                  onChange([...list, ...added]);
                  setPaste("");
                  setShowPaste(false);
                }}
              >
                <Plus />
                {t("banks.paste.add", { count: pasted.length })}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {list.length > 0 && (
        <ol className="flex flex-col gap-2">
          {list.map((o, i) => (
            <li
              key={o.id}
              className={cn(
                "flex flex-wrap items-center gap-2",
                extra && "rounded-lg border p-2 sm:flex-nowrap",
              )}
            >
              <Input
                className="h-11 w-28 shrink-0"
                value={o.code}
                aria-label={t("banks.codeOf", { n: i + 1 })}
                placeholder={t("banks.code")}
                onChange={(e) => set(o.id, { code: e.target.value })}
              />
              <Input
                ref={(el) => {
                  if (el) refs.current.set(o.id, el);
                  else refs.current.delete(o.id);
                }}
                className="h-11 min-w-48 flex-1"
                value={o.description}
                aria-label={t("banks.descriptionOf", { code: o.code || i + 1 })}
                placeholder={t("banks.description")}
                onChange={(e) => set(o.id, { description: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  const next = list[i + 1];
                  if (next) setFocusId(next.id);
                  else addRow();
                }}
              />
              {extra?.(o)}
              <Button
                variant="ghost"
                size="icon"
                className="size-11 shrink-0 text-muted-foreground hover:text-destructive"
                aria-label={t("banks.removeObjective", { code: o.code || i + 1 })}
                onClick={() =>
                  onRemove ? onRemove(o) : onChange(list.filter((x) => x.id !== o.id))
                }
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ol>
      )}
      <Button variant="outline" size="lg" className="h-11 self-start" onClick={addRow}>
        <Plus />
        {t("banks.addObjective")}
      </Button>
    </div>
  );
}

/** Saved banks, loaded once. */
export function useSavedBanks(): ObjectiveBank[] {
  const [banks, setBanks] = useState<ObjectiveBank[]>([]);
  useEffect(() => {
    let live = true;
    bankStore()
      .all()
      .then((list) => live && setBanks(list))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return banks;
}
