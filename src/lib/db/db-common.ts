import Database from "@tauri-apps/plugin-sql";
import { APP_DOCS_DIR } from "@/lib/fs";

const DB_PATH = `${APP_DOCS_DIR}/db/resume-tailor.db`;

export type PageRequest = {
  page: number;
  size: number;
};

export async function withDB<T>(fn: (db: Database) => Promise<T>): Promise<T> {
  const db = await Database.load(`sqlite:${DB_PATH}`);
  try {
    return await fn(db);
  } finally {
    await db.close();
  }
}
