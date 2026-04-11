import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useCallback } from "react";
import {
  MDXEditor,
  headingsPlugin,
  listsPlugin,
  quotePlugin,
  thematicBreakPlugin,
  markdownShortcutPlugin,
  toolbarPlugin,
  BoldItalicUnderlineToggles,
  BlockTypeSelect,
  ListsToggle,
  Separator,
  InsertThematicBreak,
  UndoRedo,
} from "@mdxeditor/editor";
import { DEFAULT_AGENT_INSTRUCTIONS } from "@/lib/ai/default-instructions";
import {
  initDirectoriesInDocs,
  ensureTextFileInDocs,
  readTextFileInDocs,
  writeTextFileInDocs,
} from "@/lib/os/fs";
import { normalizeError, notifyError } from "@/lib/notify-error";
import { queryKeys } from "@/lib/query-keys";

const PROMPT_PATH = "content/prompt.md";
const SAVE_DEBOUNCE_MS = 500;

const INSTRUCTIONS_PLACEHOLDER = `
Edit the system prompt for the tailoring assistant. This text is sent as the agent instructions when you chat.

You can describe tone, tool usage, LaTeX rules, and how to align the resume with job descriptions.
`.trim();

function InstructionsToolbar() {
  return (
    <>
      <UndoRedo />
      <Separator />
      <BoldItalicUnderlineToggles />
      <Separator />
      <BlockTypeSelect />
      <Separator />
      <ListsToggle />
      <Separator />
      <InsertThematicBreak />
    </>
  );
}

function instructionsToolbarContents() {
  return <InstructionsToolbar />;
}

const instructionsEditorPlugins = [
  toolbarPlugin({
    toolbarContents: instructionsToolbarContents,
  }),
  headingsPlugin(),
  listsPlugin(),
  quotePlugin(),
  thematicBreakPlugin(),
  markdownShortcutPlugin(),
];

export function InstructionsView() {
  const queryClient = useQueryClient();
  const { data: markdown, isPending, isError, error } = useQuery({
    queryKey: queryKeys.instructions(PROMPT_PATH),
    queryFn: async () => {
      await initDirectoriesInDocs();
      await ensureTextFileInDocs(PROMPT_PATH, DEFAULT_AGENT_INSTRUCTIONS);
      return readTextFileInDocs(PROMPT_PATH);
    },
  });

  const loadedRef = useRef(false);
  loadedRef.current = markdown !== undefined;

  const timerRef = useRef<number | undefined>(undefined);
  const lastInstructionsErrorToastRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!isError || error == null) {
      lastInstructionsErrorToastRef.current = undefined;
      return;
    }
    const msg = normalizeError(error, "Could not load instructions.");
    if (lastInstructionsErrorToastRef.current === msg) return;
    lastInstructionsErrorToastRef.current = msg;
    notifyError(msg);
  }, [isError, error]);

  const handleChange = useCallback(
    (value: string) => {
      if (!loadedRef.current) return;
      window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        void writeTextFileInDocs(PROMPT_PATH, value).then(() => {
          void queryClient.invalidateQueries({
            queryKey: queryKeys.instructions(PROMPT_PATH),
          });
        });
      }, SAVE_DEBOUNCE_MS);
    },
    [queryClient],
  );

  useEffect(() => {
    return () => window.clearTimeout(timerRef.current);
  }, []);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {isPending || markdown === undefined ? (
        <div className="text-muted-foreground flex flex-1 items-center justify-center text-sm">
          Loading...
        </div>
      ) : isError ? (
        <div className="text-destructive flex flex-1 items-center justify-center px-4 text-center text-sm">
          {error instanceof Error ? error.message : "Could not load instructions."}
        </div>
      ) : (
        <MDXEditor
          className="persona-mdx-root flex min-h-0 flex-1 flex-col"
          contentEditableClassName="max-w-none p-4 text-foreground"
          markdown={markdown}
          placeholder={INSTRUCTIONS_PLACEHOLDER}
          onChange={handleChange}
          plugins={instructionsEditorPlugins}
        />
      )}
    </div>
  );
}
