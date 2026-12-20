import { inDesktop } from "@/lib/tauri";

/** Saved records of one kind, each stored as JSON text under its id. */
export interface RecordStore<T extends { id: string }> {
  /** Every record, in no particular order. */
  all(): Promise<T[]>;
  get(id: string): Promise<T | null>;
  /** Inserts or replaces the record with the same id. */
  save(record: T): Promise<void>;
  remove(id: string): Promise<void>;
}

export interface RecordFormat<T> {
  serialize(record: T): string;
  /** Null when the text is not a record of this kind. */
  parse(text: string): T | null;
}

/** Keeps records in localStorage under one key. Used outside the desktop app and in tests. */
export function localRecordStore<T extends { id: string }>(
  key: string,
  format: RecordFormat<T>,
  storage: Storage = globalThis.localStorage,
): RecordStore<T> {
  const readAll = (): Record<string, string> => {
    try {
      const raw = storage.getItem(key);
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  };
  const writeAll = (all: Record<string, string>) => storage.setItem(key, JSON.stringify(all));
  return {
    async all() {
      return Object.values(readAll())
        .map(format.parse)
        .filter((r): r is T => r !== null);
    },
    async get(id) {
      const text = readAll()[id];
      return text ? format.parse(text) : null;
    },
    async save(record) {
      writeAll({ ...readAll(), [record.id]: format.serialize(record) });
    },
    async remove(id) {
      const { [id]: _removed, ...rest } = readAll();
      writeAll(rest);
    },
  };
}

const DATABASE_URL = "sqlite:qoreksiin.db";

/**
 * Keeps records in a table of the app's SQLite database (see `src-tauri/src/lib.rs`). The table
 * has `id`, `data` and the columns `columns` returns, which are copies of fields kept for listing.
 */
export function sqlRecordStore<T extends { id: string }>(
  table: string,
  format: RecordFormat<T>,
  columns: (record: T) => Record<string, string | number>,
): RecordStore<T> {
  let db: Promise<import("@tauri-apps/plugin-sql").default> | null = null;
  const open = () => {
    db ??= import("@tauri-apps/plugin-sql").then(({ default: Database }) =>
      Database.load(DATABASE_URL),
    );
    return db;
  };
  const parseRows = (rows: { data: string }[]) =>
    rows.map((r) => format.parse(r.data)).filter((r): r is T => r !== null);

  return {
    async all() {
      return parseRows(
        await (await open()).select<{ data: string }[]>(`SELECT data FROM ${table}`),
      );
    },
    async get(id) {
      const rows = await (await open()).select<{ data: string }[]>(
        `SELECT data FROM ${table} WHERE id = $1`,
        [id],
      );
      return parseRows(rows)[0] ?? null;
    },
    async save(record) {
      const extra = columns(record);
      const names = ["id", ...Object.keys(extra), "data"];
      const values = [record.id, ...Object.values(extra), format.serialize(record)];
      const updates = names
        .slice(1)
        .map((n) => `${n} = excluded.${n}`)
        .join(", ");
      await (await open()).execute(
        `INSERT INTO ${table} (${names.join(", ")})
         VALUES (${names.map((_, i) => `$${i + 1}`).join(", ")})
         ON CONFLICT(id) DO UPDATE SET ${updates}`,
        values,
      );
    },
    async remove(id) {
      await (await open()).execute(`DELETE FROM ${table} WHERE id = $1`, [id]);
    },
  };
}

/** SQLite in the desktop app, localStorage elsewhere. */
export function recordStore<T extends { id: string }>(
  table: string,
  localKey: string,
  format: RecordFormat<T>,
  columns: (record: T) => Record<string, string | number>,
): RecordStore<T> {
  return inDesktop() ? sqlRecordStore(table, format, columns) : localRecordStore(localKey, format);
}
