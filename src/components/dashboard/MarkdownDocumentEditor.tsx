import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  MDXEditor, headingsPlugin, listsPlugin, quotePlugin, thematicBreakPlugin,
  markdownShortcutPlugin, toolbarPlugin, BoldItalicUnderlineToggles,
  BlockTypeSelect, ListsToggle, Separator, InsertThematicBreak, UndoRedo,
} from "@mdxeditor/editor";
import { Button } from "@/components/ui/button";
import { EditorialPageHeader } from "@/components/EditorialPageHeader";
import { initDirectoriesInDocs, ensureTextFileInDocs, readTextFileInDocs, writeTextFileInDocs } from "@/lib/os/fs";
import { useSystemTheme } from "@/hooks/use-system-theme";
import { notifyError } from "@/lib/notify-error";

const drafts = new Map<string, string>();
const writes = new Map<string, Promise<void>>();

const plugins = [
  toolbarPlugin({ toolbarContents: () => <><UndoRedo /><Separator /><BoldItalicUnderlineToggles /><Separator /><BlockTypeSelect /><Separator /><ListsToggle /><Separator /><InsertThematicBreak /></> }),
  headingsPlugin(), listsPlugin(), quotePlugin(), thematicBreakPlugin(), markdownShortcutPlugin(),
];

type Props = {
  title: string;
  description: string;
  path: string;
  queryKey: readonly string[];
  initialContent?: string;
  placeholder: string;
};

export function MarkdownDocumentEditor({ title, description, path, queryKey, initialContent = "", placeholder }: Props) {
  const queryClient = useQueryClient();
  const dark = useSystemTheme();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey,
    queryFn: async () => {
      await writes.get(path);
      if (drafts.has(path)) return drafts.get(path)!;
      await initDirectoriesInDocs();
      await ensureTextFileInDocs(path, initialContent);
      return readTextFileInDocs(path);
    },
    retry: 1,
    refetchOnWindowFocus: false,
  });
  const [saveState, setSaveState] = useState<"saved" | "pending" | "saving" | "error">(drafts.has(path) ? "pending" : "saved");
  const pending = useRef<string | null>(drafts.get(path) ?? null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const queue = useRef(writes.get(path) ?? Promise.resolve());
  const mounted = useRef(true);
  const lastValue = useRef<string | undefined>(undefined);
  if (lastValue.current === undefined && data !== undefined) lastValue.current = data;

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    // Serialize writes so a slower save cannot overwrite newer edits.
    queue.current = queue.current.then(async () => {
      const value = pending.current;
      if (value === null) return;
      if (mounted.current) setSaveState("saving");
      try {
        await writeTextFileInDocs(path, value);
        queryClient.setQueryData(queryKey, value);
        if (drafts.get(path) === value) drafts.delete(path);
        if (pending.current === value) pending.current = null;
        if (mounted.current) setSaveState(pending.current === null ? "saved" : "pending");
      } catch {
        if (mounted.current) setSaveState("error");
        notifyError(`Could not save ${title.toLowerCase()}. Your latest changes are still in this editor. Try saving again.`);
      }
    });
    writes.set(path, queue.current);
    return queue.current;
  }, [path, queryClient, queryKey, title]);
  const flushRef = useRef(flush);
  flushRef.current = flush;

  useEffect(() => {
    mounted.current = true;
    if (pending.current !== null) void flushRef.current();
    const onPageHide = () => { void flushRef.current(); };
    window.addEventListener("pagehide", onPageHide);
    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
      void flushRef.current();
      window.removeEventListener("pagehide", onPageHide);
    };
  }, []);

  function handleChange(value: string) {
    if (data === undefined || value === lastValue.current) return;
    lastValue.current = value;
    pending.current = value;
    drafts.set(path, value);
    queryClient.setQueryData(queryKey, value);
    setSaveState("pending");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { void flush(); }, 500);
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col" aria-label={title}>
      <div className="flex shrink-0 flex-wrap items-start justify-between gap-3 border-b px-5 py-5 sm:px-8">
        <EditorialPageHeader compact title={title} description={description} className="min-w-0 flex-1" />
        {data !== undefined && <div className="flex items-center gap-2">
          <span role="status" className={`text-xs ${saveState === "error" ? "text-destructive" : "text-muted-foreground"}`}>
            {saveState === "saved" ? "All changes saved" : saveState === "saving" ? "Saving…" : saveState === "error" ? "Changes not saved" : "Unsaved changes"}
          </span>
          {saveState === "error" && <Button size="sm" variant="outline" onClick={() => void flush()}>Try saving again</Button>}
        </div>}
      </div>
      {isError ? (
        <div role="alert" className="m-auto space-y-3 p-6 text-center">
          <p className="text-sm">Could not load {title.toLowerCase()}. Check that the app can access your Documents folder.</p>
          <Button variant="outline" onClick={() => void refetch()}>Try again</Button>
        </div>
      ) : isPending || data === undefined ? (
        <div role="status" className="text-muted-foreground m-auto p-6 text-sm">Loading {title.toLowerCase()}…</div>
      ) : (
        <MDXEditor className={`persona-mdx-root flex min-h-0 flex-1 flex-col ${dark ? "dark-theme" : ""}`} contentEditableClassName="mx-auto w-full max-w-3xl px-5 py-6 text-foreground leading-relaxed sm:px-8" markdown={data} placeholder={placeholder} onChange={handleChange} plugins={plugins} />
      )}
    </section>
  );
}
