import { openPath } from "@tauri-apps/plugin-opener";
import { FolderOpen } from "lucide-react";
import { useCallback, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { runDebugSql } from "@/lib/db/debug-sql";
import { notifyError } from "@/lib/notify-error";
import { APP_DOCS_DIR, initDirectoriesInDocs } from "@/lib/os/fs";

const SQL_LIST_TABLES = `SELECT name FROM sqlite_master WHERE type='table';`;

/** Column names, types, and constraints; change the table name as needed. */
const SQL_TABLE_SCHEMA = `PRAGMA table_info(resumes);`;

export function DebugSettingsSection() {
  const sqlTextareaRef = useRef<HTMLTextAreaElement>(null);
  const [sql, setSql] = useState("");
  const [output, setOutput] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [openingDocs, setOpeningDocs] = useState(false);
  const [openDocsError, setOpenDocsError] = useState<string | null>(null);

  const openDocsFolder = useCallback(async () => {
    setOpenDocsError(null);
    setOpeningDocs(true);
    try {
      await initDirectoriesInDocs();
      await openPath(APP_DOCS_DIR);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      setOpenDocsError(message);
      notifyError(message);
    } finally {
      setOpeningDocs(false);
    }
  }, []);

  const run = useCallback(async () => {
    setError(null);
    setOutput(null);
    setBusy(true);
    try {
      const r = await runDebugSql(sql);
      if (r.kind === "rows") {
        setOutput(JSON.stringify(r.rows, null, 2));
      } else {
        setOutput(
          JSON.stringify(
            {
              rowsAffected: r.result.rowsAffected,
              lastInsertId: r.result.lastInsertId,
            },
            null,
            2,
          ),
        );
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      setError(message);
      notifyError(message);
    } finally {
      setBusy(false);
    }
  }, [sql]);

  const autofillSql = useCallback((next: string) => {
    setSql(next);
    queueMicrotask(() => sqlTextareaRef.current?.focus());
  }, []);

  return (
    <div className="space-y-6">
      <p className="text-muted-foreground text-sm leading-relaxed">
        SQLite against the local app database (Tauri desktop only). One
        statement per run.
      </p>
      <div className="space-y-2">
        <p className="text-muted-foreground text-[0.65rem] font-medium tracking-[0.2em] uppercase">
          Filesystem
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-fit font-normal"
            disabled={openingDocs}
            onClick={() => void openDocsFolder()}
          >
            <FolderOpen className="size-4" aria-hidden />
            {openingDocs ? "Opening…" : "Show app documents folder"}
          </Button>
          <p className="text-muted-foreground max-w-xl text-xs leading-relaxed">
            Opens <span className="font-mono">{APP_DOCS_DIR}</span> in the
            system file manager.
          </p>
        </div>
        {openDocsError ? (
          <p className="text-destructive text-sm">{openDocsError}</p>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="font-normal"
          onClick={() => autofillSql(SQL_LIST_TABLES)}
        >
          List tables
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="font-normal"
          onClick={() => autofillSql(SQL_TABLE_SCHEMA)}
        >
          Table schema (resumes)
        </Button>
      </div>
      <div className="space-y-2">
        <p className="text-muted-foreground text-[0.65rem] font-medium tracking-[0.2em] uppercase">
          Query
        </p>
        <Textarea
          ref={sqlTextareaRef}
          value={sql}
          onChange={(e) => setSql(e.target.value)}
          placeholder="SELECT * FROM resumes LIMIT 10;"
          className="min-h-[132px] font-mono text-sm leading-relaxed"
          spellCheck={false}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              if (!busy && sql.trim()) void run();
            }
          }}
        />
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <Button
          type="button"
          className="w-full sm:w-auto"
          disabled={busy || !sql.trim()}
          onClick={() => void run()}
        >
          {busy ? "Running…" : "Run"}
        </Button>
        <p className="text-muted-foreground text-xs sm:text-right">
          Ctrl+Enter or ⌘+Enter
        </p>
      </div>

      {error ? (
        <div className="space-y-2">
          <p className="text-muted-foreground text-[0.65rem] font-medium tracking-[0.2em] uppercase">
            Error
          </p>
          <pre className="bg-destructive/10 text-destructive max-h-80 overflow-auto rounded-lg px-3 py-3 font-mono text-xs leading-relaxed whitespace-pre-wrap">
            {error}
          </pre>
        </div>
      ) : null}

      {output !== null && !error ? (
        <div className="space-y-2">
          <p className="text-muted-foreground text-[0.65rem] font-medium tracking-[0.2em] uppercase">
            Result
          </p>
          <pre className="bg-muted/45 max-h-96 overflow-auto rounded-lg px-3 py-3 font-mono text-xs leading-relaxed whitespace-pre-wrap">
            {output}
          </pre>
        </div>
      ) : null}
    </div>
  );
}
