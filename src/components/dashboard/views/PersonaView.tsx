import { useQuery } from "@tanstack/react-query";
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
import {
  initDirectoriesInDocs,
  ensureTextFileInDocs,
  readTextFileInDocs,
  writeTextFileInDocs,
} from "@/lib/fs";
import { queryKeys } from "@/lib/query-keys";

const PERSONA_PATH = "content/persona.md";
const SAVE_DEBOUNCE_MS = 500;

const PERSONA_PLACEHOLDER = `
Enter your details here. Be sure to include:
 - Education
 - Experience
 - Projects
 - Accomplishments
 - Skills
The information entered here will be the basis for tailored resume points for various job applications.
`.trim();

export function PersonaView() {
  const { data: markdown, isPending, isError, error } = useQuery({
    queryKey: queryKeys.persona(PERSONA_PATH),
    queryFn: async () => {
      await initDirectoriesInDocs();
      await ensureTextFileInDocs(PERSONA_PATH, "");
      return readTextFileInDocs(PERSONA_PATH);
    },
  });

  const loadedRef = useRef(false);
  loadedRef.current = markdown !== undefined;

  const timerRef = useRef<number | undefined>(undefined);

  const handleChange = useCallback((value: string) => {
    if (!loadedRef.current) return;
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      writeTextFileInDocs(PERSONA_PATH, value);
    }, SAVE_DEBOUNCE_MS);
  }, []);

  useEffect(() => {
    return () => window.clearTimeout(timerRef.current);
  }, []);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {isPending || markdown === undefined ? (
        <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
          Loading...
        </div>
      ) : isError ? (
        <div className="flex flex-1 items-center justify-center px-4 text-center text-sm text-destructive">
          {error instanceof Error ? error.message : "Could not load persona."}
        </div>
      ) : (
        <MDXEditor
          className="persona-mdx-root flex min-h-0 flex-1 flex-col"
          contentEditableClassName="max-w-none p-4 text-foreground"
          markdown={markdown}
          placeholder={PERSONA_PLACEHOLDER}
          onChange={handleChange}
          plugins={[
            toolbarPlugin({
              toolbarContents: () => (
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
              ),
            }),
            headingsPlugin(),
            listsPlugin(),
            quotePlugin(),
            thematicBreakPlugin(),
            markdownShortcutPlugin(),
          ]}
        />
      )}
    </div>
  );
}
