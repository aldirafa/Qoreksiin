/** One student in a saved class list. */
export interface RosterStudent {
  /** Unique within the class. */
  id: string;
  /** Attendance number (nomor absen), or null when the class list has none. */
  absen: number | null;
  name: string;
}

/** A saved class list (daftar kelas) the teacher reuses across exams. */
export interface ClassRoster {
  id: string;
  /** Class name, e.g. "VII-A". Copied to each sheet's `className`. */
  name: string;
  /** Students, ordered by attendance number. */
  students: RosterStudent[];
  /** ISO timestamps. */
  createdAt: string;
  updatedAt: string;
}

/** What the class list page shows for one class, without its students. */
export interface RosterSummary {
  id: string;
  name: string;
  studentCount: number;
  updatedAt: string;
}
