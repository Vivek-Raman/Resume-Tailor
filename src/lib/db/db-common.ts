import { appLifecycle } from "@/lib/app-lifecycle";
import Database from "@tauri-apps/plugin-sql";
import { APP_DOCS_DIR } from "@/lib/os/fs";

const DB_PATH = `${APP_DOCS_DIR}/db/resume-tailor.db`;

export type PageRequest = {
  page: number;
  size: number;
};

export async function withDB<T>(fn: (db: Database) => Promise<T>): Promise<T> {
  return appLifecycle.write(async () => {
    const db = await Database.load(`sqlite:${DB_PATH}`);
    try {
      await db.execute("PRAGMA foreign_keys = ON");
      return await fn(db);
    } finally {
      await db.close();
    }
  });
}
