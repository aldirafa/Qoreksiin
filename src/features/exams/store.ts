import { inDesktop } from "@/lib/tauri";
import type { ExamDocument, ExamSummary } from "@/types/exam";
import { summarize } from "./document";
import { parseExam, serializeExam } from "./exam-file";

/** Where saved exams live. */
export interface ExamStore {
  /** Saved exams, most recently changed first. */
  list(): Promise<ExamSummary[]>;
  get(id: string): Promise<ExamDocument | null>;
  /** Inserts or replaces the exam with the same id. */
  save(doc: ExamDocument): Promise<void>;
  remove(id: string): Promise<void>;
}

function byUpdatedDesc(a: ExamSummary, b: ExamSummary): number {
  return b.updatedAt.localeCompare(a.updatedAt);
}

// ----------------------------------------------------------------- browser (dev and tests)

const LOCAL_KEY = "qoreksiin.exams";

/** Keeps exams in localStorage. Used outside the desktop app, where there is no database. */
export function localExamStore(storage: Storage = globalThis.localStorage): ExamStore {
  const readAll = (): Record<string, string> => {
    try {
      const raw = storage.getItem(LOCAL_KEY);
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  };
  const writeAll = (all: Record<string, string>) => storage.setItem(LOCAL_KEY, JSON.stringify(all));
  const parse = (text: string) => {
    try {
      return parseExam(text, { keepIds: true });
    } catch {
      return null;
    }
  };

  return {
    async list() {
      return Object.values(readAll())
        .map(parse)
        .filter((d): d is ExamDocument => d !== null)
        .map(summarize)
        .sort(byUpdatedDesc);
    },
    async get(id) {
      const text = readAll()[id];
      return text ? parse(text) : null;
    },
    async save(doc) {
      writeAll({ ...readAll(), [doc.id]: serializeExam(doc) });
    },
    async remove(id) {
      const { [id]: _removed, ...rest } = readAll();
      writeAll(rest);
    },
  };
}

// ----------------------------------------------------------------- desktop (SQLite)

const DATABASE_URL = "sqlite:qoreksiin.db";

interface SummaryRow {
  id: string;
  title: string;
  subject: string;
  exam_date: string;
  updated_at: string;
  question_count: number;
  student_count: number;
  class_names: string;
}

function parseClassNames(json: string): string[] {
  try {
    const list: unknown = JSON.parse(json);
    return Array.isArray(list) ? list.filter((c): c is string => typeof c === "string") : [];
  } catch {
    return [];
  }
}

/** Keeps exams in the app's SQLite database (see `src-tauri/src/lib.rs` for the schema). */
export function sqlExamStore(): ExamStore {
  let db: Promise<import("@tauri-apps/plugin-sql").default> | null = null;
  const open = () => {
    db ??= import("@tauri-apps/plugin-sql").then(({ default: Database }) =>
      Database.load(DATABASE_URL),
    );
    return db;
  };

  return {
    async list() {
      const rows = await (await open()).select<SummaryRow[]>(
        `SELECT id, title, subject, exam_date, updated_at, question_count, student_count,
                class_names
           FROM exams ORDER BY updated_at DESC`,
      );
      return rows.map((r) => ({
        id: r.id,
        title: r.title,
        subject: r.subject,
        date: r.exam_date,
        updatedAt: r.updated_at,
        questionCount: r.question_count,
        studentCount: r.student_count,
        classNames: parseClassNames(r.class_names),
      }));
    },
    async get(id) {
      const rows = await (await open()).select<{ data: string }[]>(
        "SELECT data FROM exams WHERE id = $1",
        [id],
      );
      const row = rows[0];
      return row ? parseExam(row.data, { keepIds: true }) : null;
    },
    async save(doc) {
      const s = summarize(doc);
      await (await open()).execute(
        `INSERT INTO exams (id, title, subject, exam_date, created_at, updated_at, question_count,
                            student_count, class_names, data)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT(id) DO UPDATE SET
           title = excluded.title, subject = excluded.subject, exam_date = excluded.exam_date,
           updated_at = excluded.updated_at, question_count = excluded.question_count,
           student_count = excluded.student_count, class_names = excluded.class_names,
           data = excluded.data`,
        [
          doc.id,
          doc.title,
          doc.subject,
          doc.date,
          doc.createdAt,
          doc.updatedAt,
          s.questionCount,
          s.studentCount,
          JSON.stringify(s.classNames),
          serializeExam(doc),
        ],
      );
    },
    async remove(id) {
      await (await open()).execute("DELETE FROM exams WHERE id = $1", [id]);
    },
  };
}

let store: ExamStore | null = null;

/** The store for this environment: SQLite in the desktop app, localStorage elsewhere. */
export function examStore(): ExamStore {
  store ??= inDesktop() ? sqlExamStore() : localExamStore();
  return store;
}
