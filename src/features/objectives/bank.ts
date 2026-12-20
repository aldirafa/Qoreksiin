import { newId } from "@/features/exams/document";
import { localRecordStore, type RecordStore, recordStore } from "@/lib/record-store";
import type { LearningObjective, ObjectiveBank } from "@/types/objectives";

const FORMAT_ID = "qoreksiin.objectives";

export function createBank(subject: string, label = "", now = new Date()): ObjectiveBank {
  const stamp = now.toISOString();
  return {
    id: newId(),
    subject: subject.trim(),
    label: label.trim(),
    objectives: [],
    createdAt: stamp,
    updatedAt: stamp,
  };
}

/** How a bank is named in lists: "IPA · Kelas 7". */
export function bankTitle(
  bank: Pick<ObjectiveBank, "subject" | "label">,
  untitled: string,
): string {
  return [bank.subject.trim(), bank.label.trim()].filter(Boolean).join(" · ") || untitled;
}

/** Objectives with a code or description; empty rows from the editor are dropped. */
export function filledObjectives(list: readonly LearningObjective[]): LearningObjective[] {
  return list.filter((o) => o.code.trim() || o.description.trim());
}

export function serializeBank(bank: ObjectiveBank): string {
  return JSON.stringify({ format: FORMAT_ID, version: 1, ...bank });
}

export function parseBank(text: string): ObjectiveBank | null {
  let root: unknown;
  try {
    root = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof root !== "object" || root === null) return null;
  const r = root as Record<string, unknown>;
  if (r.format !== FORMAT_ID || typeof r.id !== "string" || !Array.isArray(r.objectives)) {
    return null;
  }
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const now = new Date().toISOString();
  return {
    id: r.id,
    subject: str(r.subject),
    label: str(r.label),
    objectives: r.objectives
      .filter((o): o is Record<string, unknown> => typeof o === "object" && o !== null)
      .map((o) => ({
        id: str(o.id) || newId(),
        code: str(o.code),
        description: str(o.description),
      })),
    createdAt: str(r.createdAt) || now,
    updatedAt: str(r.updatedAt) || now,
  };
}

const FORMAT = { serialize: serializeBank, parse: parseBank };

/** Where TP banks live, sorted by subject then label. */
export interface BankStore {
  all(): Promise<ObjectiveBank[]>;
  get(id: string): Promise<ObjectiveBank | null>;
  save(bank: ObjectiveBank): Promise<void>;
  remove(id: string): Promise<void>;
}

const bySubject = (a: ObjectiveBank, b: ObjectiveBank) =>
  a.subject.localeCompare(b.subject, undefined, { sensitivity: "base" }) ||
  a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: "base" });

function sorted(records: RecordStore<ObjectiveBank>): BankStore {
  return {
    all: async () => (await records.all()).sort(bySubject),
    get: (id) => records.get(id),
    save: (bank) => records.save(bank),
    remove: (id) => records.remove(id),
  };
}

export function localBankStore(storage: Storage = globalThis.localStorage): BankStore {
  return sorted(localRecordStore("qoreksiin.objectiveBanks", FORMAT, storage));
}

let store: BankStore | null = null;

/** SQLite in the desktop app, localStorage elsewhere. */
export function bankStore(): BankStore {
  store ??= sorted(
    recordStore("objective_banks", "qoreksiin.objectiveBanks", FORMAT, (b) => ({
      subject: b.subject,
      label: b.label,
      created_at: b.createdAt,
      updated_at: b.updatedAt,
      objective_count: filledObjectives(b.objectives).length,
    })),
  );
  return store;
}
