import type { UIMessage } from "ai";

import { withDB } from "./db-common";

export class MessageRepository {
  static async init() {
    return withDB(async (db) => {
      await db.execute(`
        CREATE TABLE IF NOT EXISTS messages (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          resume_id INTEGER NOT NULL REFERENCES resumes(id) ON DELETE CASCADE,
          message_id TEXT NOT NULL,
          role TEXT NOT NULL,
          parts TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `.trim());
      await db.execute(`
        CREATE INDEX IF NOT EXISTS idx_messages_resume_id ON messages (resume_id, id ASC)
      `.trim());
    });
  }

  static async getByResumeId(resumeId: number): Promise<UIMessage[]> {
    return withDB(async (db) => {
      const rows = await db.select<
        { message_id: string; role: string; parts: string }[]
      >(
        "SELECT message_id, role, parts FROM messages WHERE resume_id = ? ORDER BY id ASC",
        [resumeId],
      );
      return rows.map((row) => ({
        id: row.message_id,
        role: row.role as UIMessage["role"],
        parts: JSON.parse(row.parts) as UIMessage["parts"],
      }));
    });
  }

  static async saveForResume(resumeId: number, messages: UIMessage[]) {
    return withDB(async (db) => {
      await db.execute("DELETE FROM messages WHERE resume_id = ?", [resumeId]);
      for (const m of messages) {
        await db.execute(
          "INSERT INTO messages (resume_id, message_id, role, parts) VALUES (?, ?, ?, ?)",
          [resumeId, m.id, m.role, JSON.stringify(m.parts)],
        );
      }
    });
  }

  static async deleteByResumeId(resumeId: number) {
    return withDB(async (db) => {
      await db.execute("DELETE FROM messages WHERE resume_id = ?", [resumeId]);
    });
  }

  /** Clears all stored chat messages (does not delete resumes). */
  static async deleteAll() {
    return withDB(async (db) => {
      await db.execute("DELETE FROM messages");
    });
  }
}
