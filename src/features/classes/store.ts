import { inDesktop } from "@/lib/tauri";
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

// ----------------------------------------------------------------- browser (dev and tests)

const LOCAL_KEY = "qoreksiin.classes";

/** Keeps classes in localStorage. Used outside the desktop app, where there is no database. */
export function localRosterStore(storage: Storage = globalThis.localStorage): RosterStore {
  const readAll = (): Record<string, string> => {
    try {
      const raw = storage.getItem(LOCAL_KEY);
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  };
  const writeAll = (all: Record<string, string>) => storage.setItem(LOCAL_KEY, JSON.stringify(all));
  const all = () =>
    Object.values(readAll())
      .map(parseRoster)
      .filter((r): r is ClassRoster => r !== null)
      .sort(byName);

  return {
    async list() {
      return all().map(summarizeRoster);
    },
    async get(id) {
      const text = readAll()[id];
      return text ? parseRoster(text) : null;
    },
    async all() {
      return all();
    },
    async save(roster) {
      writeAll({ ...readAll(), [roster.id]: serializeRoster(roster) });
    },
    async remove(id) {
      const { [id]: _removed, ...rest } = readAll();
      writeAll(rest);
    },
  };
}

// ----------------------------------------------------------------- desktop (SQLite)

const DATABASE_URL = "sqlite:qoreksiin.db";

/** Keeps classes in the app's SQLite database (see `src-tauri/src/lib.rs` for the schema). */
export function sqlRosterStore(): RosterStore {
  let db: Promise<import("@tauri-apps/plugin-sql").default> | null = null;
  const open = () => {
    db ??= import("@tauri-apps/plugin-sql").then(({ default: Database }) =>
      Database.load(DATABASE_URL),
    );
    return db;
  };
  const all = async () => {
    const rows = await (await open()).select<{ data: string }[]>("SELECT data FROM classes");
    return rows
      .map((r) => parseRoster(r.data))
      .filter((r): r is ClassRoster => r !== null)
      .sort(byName);
  };

  return {
    async list() {
      const rows = await (await open()).select<
        { id: string; name: string; student_count: number; updated_at: string }[]
      >("SELECT id, name, student_count, updated_at FROM classes");
      return rows
        .map((r) => ({
          id: r.id,
          name: r.name,
          studentCount: r.student_count,
          updatedAt: r.updated_at,
        }))
        .sort(byName);
    },
    async get(id) {
      const rows = await (await open()).select<{ data: string }[]>(
        "SELECT data FROM classes WHERE id = $1",
        [id],
      );
      const row = rows[0];
      return row ? parseRoster(row.data) : null;
    },
    all,
    async save(roster) {
      const s = summarizeRoster(roster);
      await (await open()).execute(
        `INSERT INTO classes (id, name, created_at, updated_at, student_count, data)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name, updated_at = excluded.updated_at,
           student_count = excluded.student_count, data = excluded.data`,
        [
          roster.id,
          roster.name,
          roster.createdAt,
          roster.updatedAt,
          s.studentCount,
          serializeRoster(roster),
        ],
      );
    },
    async remove(id) {
      await (await open()).execute("DELETE FROM classes WHERE id = $1", [id]);
    },
  };
}

let store: RosterStore | null = null;

/** The store for this environment: SQLite in the desktop app, localStorage elsewhere. */
export function rosterStore(): RosterStore {
  store ??= inDesktop() ? sqlRosterStore() : localRosterStore();
  return store;
}
