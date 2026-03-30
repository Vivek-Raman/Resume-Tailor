import type { QueryResult } from "@tauri-apps/plugin-sql";

import { withDB } from "./db-common";

export type DebugSqlResult =
  | { kind: "rows"; rows: Record<string, unknown>[] }
  | { kind: "execute"; result: QueryResult };

/** First significant SQL keyword after stripping a leading line comment. */
function firstSqlKeyword(sql: string): string {
  const lines = sql.split("\n");
  let body = "";
  for (const line of lines) {
    const t = line.trim();
    if (t.length === 0 || t.startsWith("--")) continue;
    body = t;
    break;
  }
  if (!body) body = sql.replace(/--[^\n]*/g, " ").trim();
  const word = body.split(/\s+/)[0]?.replace(/[;(,]/g, "") ?? "";
  return word.toUpperCase();
}

function shouldUseSelect(sql: string): boolean {
  const kw = firstSqlKeyword(sql);
  return (
    kw === "SELECT" ||
    kw === "WITH" ||
    kw === "PRAGMA" ||
    kw === "EXPLAIN" ||
    kw === "VALUES"
  );
}

/**
 * Run a single SQL statement for debugging. SELECT-like statements use `select`;
 * everything else uses `execute`.
 */
export async function runDebugSql(sql: string): Promise<DebugSqlResult> {
  const trimmed = sql.trim().replace(/;\s*$/, "");
  if (!trimmed) {
    throw new Error("Empty SQL");
  }

  return withDB(async (db) => {
    if (shouldUseSelect(trimmed)) {
      const rows = await db.select<Record<string, unknown>[]>(trimmed);
      return { kind: "rows", rows };
    }
    const result = await db.execute(trimmed);
    return { kind: "execute", result };
  });
}
