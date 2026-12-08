"use client";

import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { RotateCcw, WrapText } from "lucide-react";

const MonacoLatexEditor = lazy(() =>
  import("@/components/tailor/monaco-latex-editor").then((m) => ({
    default: m.MonacoLatexEditor,
  })),
);

import { useDashboard } from "@/context/DashboardContext";
import { fileExistsInDocs, initDirectoriesInDocs } from "@/lib/os/fs";
import {
  readResumeMainTex,
  resumeMainTexRelativePath,
  writeResumeMainTex,
} from "@/lib/os/source";
import { Button } from "@/components/ui/button";
import { notifyErrorFromUnknown } from "@/lib/notify-error";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

import { appLifecycle } from "@/lib/app-lifecycle";

const SAVE_DEBOUNCE_MS = 500;

function usePrefersDarkMonacoTheme(): "vs-dark" | "vs" {
  const [dark, setDark] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
      : false,
  );

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => setDark(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return dark ? "vs-dark" : "vs";
}

export function SourceEditor({ className, toolbar }: { className?: string; toolbar: HTMLDivElement | null }) {
  const { selectedResume, requestPdfRebuild } = useDashboard();
  const resumeId = selectedResume?.id ?? null;
  const theme = usePrefersDarkMonacoTheme();

  const [text, setText] = useState("");
  const [persistedText, setPersistedText] = useState<string | null>(null);
  const [loadState, setLoadState] = useState<
    "idle" | "loading" | "ready" | "missing" | "error"
  >("idle");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saveError, setSaveError] = useState(false);
  const saveQueue = useRef(Promise.resolve());
  const [saving, setSaving] = useState(false);
  const [wordWrapEnabled, setWordWrapEnabled] = useState(true);

  const textRef = useRef(text);
  textRef.current = text;
  const persistedRef = useRef<string | null>(null);
  persistedRef.current = persistedText;

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastLoadedResumeIdRef = useRef<number | null>(null);

  useEffect(() => {
    if (saveTimerRef.current != null) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    if (resumeId == null) {
      setText("");
      setPersistedText(null);
      setLoadState("idle");
      setLoadError(null);
      lastLoadedResumeIdRef.current = null;
      return;
    }

    let cancelled = false;

    void (async () => {
      const prevId = lastLoadedResumeIdRef.current;
      if (prevId != null && prevId !== resumeId) {
        try {
          if (textRef.current !== persistedRef.current) {
            await appLifecycle.flush(resumeMainTexRelativePath(prevId));
            requestPdfRebuild();
          }
        } catch (e) {
          if (!cancelled) {
            setLoadError(e instanceof Error ? e.message : String(e));
            setLoadState("error");
          }
          return;
        }
      }

      if (cancelled) return;

      setLoadState("loading");
      setLoadError(null);
      setText("");
      setPersistedText(null);

      try {
        await initDirectoriesInDocs();
        const rel = resumeMainTexRelativePath(resumeId);
        if (!(await fileExistsInDocs(rel))) {
          if (!cancelled) {
            setText("");
            setPersistedText(null);
            setLoadState("missing");
            lastLoadedResumeIdRef.current = resumeId;
          }
          return;
        }
        const persisted = await readResumeMainTex(resumeId);
        const content = appLifecycle.draft(resumeMainTexRelativePath(resumeId)) ?? persisted;
        if (cancelled) return;
        setText(content);
        setPersistedText(persisted);
        setLoadState("ready");
        lastLoadedResumeIdRef.current = resumeId;
      } catch (e) {
        if (cancelled) return;
        setLoadError(e instanceof Error ? e.message : String(e));
        setLoadState("error");
        setText("");
        setPersistedText(null);
        lastLoadedResumeIdRef.current = null;
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [resumeId, requestPdfRebuild, loadAttempt]);

  const flushSave = useCallback(async () => {
    if (resumeId == null || loadState !== "ready") return;
    const next = textRef.current;
    if (next === persistedRef.current) return;
    setSaving(true);
    setSaveError(false);
    try {
      const write = saveQueue.current.then(() => appLifecycle.flush(resumeMainTexRelativePath(resumeId)));
      saveQueue.current = write.catch(() => {});
      await write;
      setPersistedText(next);
      requestPdfRebuild();
    } catch (error) {
      setSaveError(true);
      notifyErrorFromUnknown(error);
    } finally {
      setSaving(false);
    }
  }, [resumeId, loadState, requestPdfRebuild]);

  const flushSaveRef = useRef(flushSave);
  flushSaveRef.current = flushSave;

  useEffect(
    () => () => {
      void flushSaveRef.current();
    },
    [],
  );

  useEffect(() => {
    if (resumeId == null || loadState !== "ready") return;
    if (text === persistedText) return;
    if (saveTimerRef.current != null) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      saveTimerRef.current = null;
      void flushSave();
    }, SAVE_DEBOUNCE_MS);
    return () => {
      if (saveTimerRef.current != null) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [text, persistedText, resumeId, loadState, flushSave]);

  const dirty = loadState === "ready" && text !== persistedText;

  if (resumeId == null) {
    return (
      <div
        className={cn(
          "text-muted-foreground flex min-h-0 flex-1 items-center justify-center px-5 py-8 text-center text-sm",
          className,
        )}
      >
        Start a resume in Chat to edit its LaTeX source here.
      </div>
    );
  }

  if (loadState === "loading") {
    return (
      <div
        className={cn(
          "text-muted-foreground flex min-h-0 flex-1 items-center justify-center text-sm",
          className,
        )}
      >
        Loading source…
      </div>
    );
  }

  if (loadState === "missing") {
    return (
      <div
        className={cn(
          "text-muted-foreground flex min-h-0 flex-1 items-center justify-center px-5 py-8 text-center text-sm",
          className,
        )}
      >
        No LaTeX source yet. Ask the assistant in Chat to create this resume.
      </div>
    );
  }

  if (loadState === "error") {
    return (
      <div
        role="alert"
        className={cn(
          "flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-5 py-8 text-center text-sm",
          className,
        )}
      >
        <p>Could not load the LaTeX source.</p>
        <p className="text-muted-foreground max-w-sm break-words">{loadError}</p>
        <Button variant="outline" onClick={() => setLoadAttempt((attempt) => attempt + 1)}>Try again</Button>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex min-h-0 min-w-0 flex-1 flex-col p-2 md:p-3",
        className,
      )}
    >
      {toolbar && loadState === "ready" && createPortal(
        <>
          <span role="status" className="text-muted-foreground sr-only whitespace-nowrap text-xs @[22rem]/resume:not-sr-only">
            {saveError ? "Changes not saved" : saving ? "Saving…" : dirty ? "Unsaved changes" : "Saved"}
          </span>
          {saveError && (
            <Button size="icon-sm" variant="outline" aria-label="Retry save" title="Retry save" onClick={() => void flushSave()}>
              <RotateCcw aria-hidden />
            </Button>
          )}
          <Label
            htmlFor="source-editor-word-wrap"
            className="text-muted-foreground flex min-h-8 cursor-pointer items-center gap-1.5 px-1 text-xs font-normal whitespace-nowrap"
            title="Wrap text"
          >
            <Checkbox
              id="source-editor-word-wrap"
              checked={wordWrapEnabled}
              onCheckedChange={(checked) => setWordWrapEnabled(checked === true)}
            />
            <WrapText className="size-4 @[18rem]/resume:hidden" aria-hidden />
            <span className="sr-only @[18rem]/resume:not-sr-only">Wrap text</span>
          </Label>
        </>,
        toolbar,
      )}
      <div className="border-border/60 relative min-h-0 min-w-0 flex-1 overflow-hidden rounded-md border">
        <Suspense
          fallback={
            <div className="text-muted-foreground flex h-full min-h-[12rem] items-center justify-center text-sm">
              Loading editor…
            </div>
          }
        >
          <MonacoLatexEditor
            value={text}
            onChange={value => {
              if (resumeId == null) return;
              appLifecycle.stage(resumeMainTexRelativePath(resumeId), value, next => writeResumeMainTex(resumeId, next));
              textRef.current = value;
              setText(value);
            }}
            theme={theme}
            wordWrapEnabled={wordWrapEnabled}
          />
        </Suspense>
      </div>
    </div>
  );
}
