import { PageRequest, withDB } from "./db-common";

export type Resume = {
  id: number;
  created_at: string;
};

export type ResumeListRequest = PageRequest & {
  /** Substring match on id (as text) and created_at; ignored when empty after trim. */
  search?: string;
};

export type ResumeListResult = {
  items: Resume[];
  /** True when another page exists after this one (fetches one extra row to detect). */
  hasMore: boolean;
};

export class ResumeRepository {
  static async init() {
    return withDB(async (db) => {
      await db.execute(`
      CREATE TABLE IF NOT EXISTS resumes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    });
  }

  static async fetchLatest(req: ResumeListRequest): Promise<ResumeListResult> {
    const search = req.search?.trim() ?? "";
    const limit = req.size + 1;
    const offset = req.page * req.size;
    return withDB(async (db) => {
      let rows: Resume[];
      if (search === "") {
        rows = await db.select<Resume[]>(
          "SELECT * FROM resumes ORDER BY created_at DESC LIMIT ? OFFSET ?",
          [limit, offset],
        );
      } else {
        rows = await db.select<Resume[]>(
          `SELECT * FROM resumes
           WHERE instr(lower(CAST(id AS TEXT)), lower(?)) > 0
              OR instr(lower(created_at), lower(?)) > 0
           ORDER BY created_at DESC LIMIT ? OFFSET ?`,
          [search, search, limit, offset],
        );
      }
      const hasMore = rows.length > req.size;
      const items = hasMore ? rows.slice(0, req.size) : rows;
      return { items, hasMore };
    });
  }

  static async create(resume: Resume) {
    return withDB(async (db) => {
      await db.execute("INSERT INTO resumes (created_at) VALUES (?)", [
        resume.created_at,
      ]);
    });
  }

  static async update(resume: Resume) {
    return withDB(async (db) => {
      await db.execute("UPDATE resumes SET created_at = ? WHERE id = ?", [
        resume.created_at,
        resume.id,
      ]);
    });
  }
}
