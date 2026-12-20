import { localRecordStore, type RecordStore, recordStore } from "@/lib/record-store";
import type { ClassRoster, RosterSummary } from "@/types/roster";
import { parseRoster, serializeRoster, summarizeRoster } from "./roster";

/** Where saved class lists live. */
export interface RosterStore {
  /** Saved classes, sorted by name. */
  list(): Promise<RosterSummary[]>;
  get(id: string): Promise<ClassRoster | null>;
  /** Every saved class with its students, sorted by name. */
  all(): Promise<ClassRoster[]>;
  /** Inserts or replaces the class with the same id. */
  save(roster: ClassRoster): Promise<void>;
  remove(id: string): Promise<void>;
}

const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });

const FORMAT = { serialize: serializeRoster, parse: parseRoster };

function sorted(records: RecordStore<ClassRoster>): RosterStore {
  const all = async () => (await records.all()).sort(byName);
  return {
    list: async () => (await all()).map(summarizeRoster),
    get: (id) => records.get(id),
    all,
    save: (roster) => records.save(roster),
    remove: (id) => records.remove(id),
  };
}

/** Keeps classes in localStorage. Used outside the desktop app, where there is no database. */
export function localRosterStore(storage: Storage = globalThis.localStorage): RosterStore {
  return sorted(localRecordStore("qoreksiin.classes", FORMAT, storage));
}

let store: RosterStore | null = null;

/** The store for this environment: SQLite in the desktop app, localStorage elsewhere. */
export function rosterStore(): RosterStore {
  store ??= sorted(
    recordStore("classes", "qoreksiin.classes", FORMAT, (r) => {
      const s = summarizeRoster(r);
      return {
        name: r.name,
        created_at: r.createdAt,
        updated_at: r.updatedAt,
        student_count: s.studentCount,
      };
    }),
  );
  return store;
}
