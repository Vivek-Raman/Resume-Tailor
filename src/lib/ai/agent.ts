import { stepCountIs, tool, ToolLoopAgent } from "ai";
import { z } from "zod";
import { DEFAULT_AGENT_INSTRUCTIONS } from "@/lib/ai/default-instructions";
import {
  APP_DOCS_DIR,
  fileExistsInDocs,
  readTextFileInDocs,
  writeTextFileInDocs,
} from "@/lib/os/fs";
import { compileTexProject, getPdfPageCount } from "@/lib/os/pdf";
import { readFile } from "@tauri-apps/plugin-fs";
import { createProvider, createProviderHeaders } from "./provider";

const AGENT_ID = "resume-tailor" as const;
const AGENT_MAX_STEPS = 20;

/** Tools read `resumeId` at execute time so the first request uses the id created just before send. */
export type ResumeIdRef = { current: number };

export function createAgentTools(resumeIdRef: ResumeIdRef) {
  return {
    readPersona: tool({
      description: "Read the user's persona/background document (persona.md).",
      inputSchema: z.object({}),
      execute: async () => {
        const content = await readTextFileInDocs("content/persona.md");
        return { content };
      },
    }),
    readResume: tool({
      description: "Read the current main.tex LaTeX source for this resume.",
      inputSchema: z.object({}),
      execute: async () => {
        const resumeId = resumeIdRef.current;
        if (resumeId < 1) {
          return {
            error:
              "No resume is selected. Create or pick a resume before tailoring.",
          };
        }
        const content = await readTextFileInDocs(
          `resumes/${resumeId}/main.tex`,
        );
        return { content };
      },
    }),
    writeResume: tool({
      description: "Write updated LaTeX content to this resume's main.tex.",
      inputSchema: z.object({
        content: z
          .string()
          .describe(
            "Full main.tex source. Single backslash for LaTeX commands (\\section), not double (\\\\section).",
          ),
      }),
      execute: async ({ content }) => {
        const resumeId = resumeIdRef.current;
        if (resumeId < 1) {
          return {
            error:
              "No resume is selected. Create or pick a resume before tailoring.",
          };
        }
        await writeTextFileInDocs(`resumes/${resumeId}/main.tex`, content);
        return { success: true as const };
      },
    }),
    compileResume: tool({
      description:
        "Compile this resume's main.tex to PDF using Tectonic. Use after edits to verify the LaTeX builds.",
      inputSchema: z.object({}),
      execute: async () => {
        const resumeId = resumeIdRef.current;
        if (resumeId < 1) {
          return {
            error:
              "No resume is selected. Create or pick a resume before compiling.",
          };
        }
        const texDir = `${APP_DOCS_DIR}/resumes/${resumeId}`;
        const result = await compileTexProject(texDir);
        const log = (result.stderr || result.stdout || "").trim();
        if (result.code !== 0) {
          return {
            success: false as const,
            exitCode: result.code,
            log: log || `Tectonic exited with code ${result.code}`,
          };
        }
        const pdfRel = `resumes/${resumeId}/main.pdf`;
        const pdfExists = await fileExistsInDocs(pdfRel);
        let pageCount = 0;
        if (pdfExists) {
          try {
            const raw = await readFile(`${APP_DOCS_DIR}/${pdfRel}`);
            pageCount = await getPdfPageCount(new Uint8Array(raw));
            console.log(`compileResume: PDF page count = ${pageCount}`);
          } catch (e) {
            console.warn("compileResume: failed to read PDF page count", e);
          }
        }

        if (pageCount > 1) {
          return {
            success: false as const,
            exitCode: result.code,
            log: `Compiled successfully, but PDF page count is ${pageCount}. Expected 1 page only.`,
          };
        }
        return {
          success: true as const,
          exitCode: result.code,
          pdfPath: pdfRel,
          pdfExists,
          pageCount,
          log: log || undefined,
        };
      },
    }),
  };
}

export type CreateAgentOptions = {
  apiKey: string;
  modelId: string;
  resumeIdRef: ResumeIdRef;
  /** System prompt; falls back to default if empty or omitted. */
  instructions?: string;
};

export function createAgent(options: CreateAgentOptions) {
  const instructions =
    options.instructions?.trim() || DEFAULT_AGENT_INSTRUCTIONS;
  const provider = createProvider({ apiKey: options.apiKey.trim() });
  if (!options.modelId) {
    throw new Error("Configure your OpenRouter model in Settings.");
  }
  return new ToolLoopAgent({
    id: AGENT_ID,
    model: provider.chat(options.modelId),
    instructions,
    tools: createAgentTools(options.resumeIdRef),
    stopWhen: stepCountIs(AGENT_MAX_STEPS),
    headers: createProviderHeaders(),
    timeout: { totalMs: 600_000 },
    maxOutputTokens: 16000,
  });
}
