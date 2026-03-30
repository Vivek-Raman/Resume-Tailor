import { PageRequest, withDB } from "./db-common";

export type Resume = {
  id?: number;
  created_at: string;
  job_summary: string;
  company_name: string;
};

export type ResumeListRequest = PageRequest & {
  /** Full-text on company, job summary, created_at; substring on id. Ignored when empty after trim. */
  search?: string;
};

/** Whitespace-separated prefix tokens for FTS5 MATCH; null if nothing to search. */
function fts5PrefixQuery(raw: string): string | null {
  const tokens = raw
    .trim()
    .split(/\s+/)
    .map((t) => t.replace(/"/g, ""))
    .filter(Boolean);
  if (tokens.length === 0) return null;
  return tokens.map((t) => `${t}*`).join(" AND ");
}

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
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          job_summary TEXT,
          company_name TEXT
        )
      `);
      await db.execute(`
        CREATE INDEX IF NOT EXISTS idx_resumes_created_at ON resumes (created_at DESC)
      `.trim());
      await db.execute(`
        CREATE VIRTUAL TABLE IF NOT EXISTS resumes_fts USING fts5(
          company_name,
          job_summary,
          created_at,
          content='resumes',
          content_rowid='id'
        )
      `.trim());
      await db.execute(`
        CREATE TRIGGER IF NOT EXISTS resumes_fts_ai AFTER INSERT ON resumes BEGIN
          INSERT INTO resumes_fts(rowid, company_name, job_summary, created_at)
          VALUES (new.id, new.company_name, new.job_summary, new.created_at);
        END
      `.trim());
      await db.execute(`
        CREATE TRIGGER IF NOT EXISTS resumes_fts_ad AFTER DELETE ON resumes BEGIN
          INSERT INTO resumes_fts(resumes_fts, rowid, company_name, job_summary, created_at)
          VALUES('delete', old.id, old.company_name, old.job_summary, old.created_at);
        END
      `.trim());
      await db.execute(`
        CREATE TRIGGER IF NOT EXISTS resumes_fts_au AFTER UPDATE ON resumes BEGIN
          INSERT INTO resumes_fts(resumes_fts, rowid, company_name, job_summary, created_at)
          VALUES('delete', old.id, old.company_name, old.job_summary, old.created_at);
          INSERT INTO resumes_fts(rowid, company_name, job_summary, created_at)
          VALUES (new.id, new.company_name, new.job_summary, new.created_at);
        END
      `.trim());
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
        const fts = fts5PrefixQuery(search);
        if (fts) {
          rows = await db.select<Resume[]>(
            `SELECT r.* FROM resumes r
             WHERE r.id IN (SELECT rowid FROM resumes_fts WHERE resumes_fts MATCH ?)
                OR instr(CAST(r.id AS TEXT), ?) > 0
             ORDER BY r.created_at DESC LIMIT ? OFFSET ?`,
            [fts, search, limit, offset],
          );
        } else {
          rows = await db.select<Resume[]>(
            `SELECT * FROM resumes
             WHERE instr(CAST(id AS TEXT), ?) > 0
             ORDER BY created_at DESC LIMIT ? OFFSET ?`,
            [search, limit, offset],
          );
        }
      }
      const hasMore = rows.length > req.size;
      const items = hasMore ? rows.slice(0, req.size) : rows;
      return { items, hasMore };
    });
  }

  static async create(resume: Resume): Promise<number> {
    return withDB(async (db) => {
      const result = await db.execute(
        "INSERT INTO resumes (created_at, job_summary, company_name) VALUES (?, ?, ?)",
        [
          resume.created_at,
          resume.job_summary ?? null,
          resume.company_name ?? null,
        ],
      );
      return Number(result.lastInsertId);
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

  static async deleteById(id: number) {
    return withDB(async (db) => {
      await db.execute("DELETE FROM resumes WHERE id = ?", [id]);
    });
  }
}
