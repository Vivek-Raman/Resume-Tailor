import { stepCountIs, tool, ToolLoopAgent, wrapLanguageModel, type ModelMessage } from "ai";
import { z } from "zod";
import { DEFAULT_AGENT_INSTRUCTIONS } from "@/lib/ai/default-instructions";
import {
  APP_DOCS_DIR,
  fileExistsInDocs,
  readTextFileInDocs,
  writeTextFileInDocs,
} from "@/lib/os/fs";
import { compileTexProject, renderResumePdf } from "@/lib/os/pdf";
import { readFile } from "@tauri-apps/plugin-fs";
import { createProvider, reasoningProviderOptions } from "./provider";
import { resumeVisionFallback, resumeVisionMessage } from "./resume-vision";
import type { ReasoningEffort } from "./settings";

const AGENT_ID = "resume-tailor" as const;
const AGENT_MAX_STEPS = 20;

// Page images belong to the live tool result, outside the saved chat messages.
const compileImages = new WeakMap<object, string[]>();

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
        "Compile this resume's main.tex to PDF. Use after edits to verify the build and review the rendered pages for short wrapped lines.",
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
        try {
          if (!(await fileExistsInDocs(pdfRel))) {
            return {
              success: false as const,
              exitCode: result.code,
              pdfExists: false,
              log: "Tectonic finished without producing main.pdf.",
            };
          }

          const raw = await readFile(`${APP_DOCS_DIR}/${pdfRel}`);
          const { pageCount, pageImages } = await renderResumePdf(raw);
          const singlePage = pageCount === 1;
          const output = {
            success: singlePage,
            exitCode: result.code,
            pdfPath: pdfRel,
            pdfExists: true,
            pageCount,
            log: singlePage
              ? log || undefined
              : `Compiled successfully, but the PDF has ${pageCount} pages. Expected one page.`,
            visualReview: pageImages.length
              ? `Rendered ${pageImages.length} of ${pageCount} PDF pages for visual review.`
              : "The PDF could not be rendered for visual review. Tell the user if you cannot verify the layout visually.",
          };
          if (pageImages.length) compileImages.set(output, pageImages);
          return output;
        } catch (error) {
          console.warn("Could not read the compiled resume PDF", error);
          return {
            success: false as const,
            exitCode: result.code,
            log: "Tectonic finished, but the PDF could not be read for page count or visual review.",
          };
        }
      },
    }),
  };
}

export type CreateAgentOptions = {
  apiKey: string;
  baseURL: string;
  modelId: string;
  effort?: ReasoningEffort;
  resumeIdRef: ResumeIdRef;
  /** System prompt; falls back to default if empty or omitted. */
  instructions?: string;
};

export function createAgent(options: CreateAgentOptions) {
  const instructions =
    options.instructions?.trim() || DEFAULT_AGENT_INSTRUCTIONS;
  const provider = createProvider({ apiKey: options.apiKey, baseURL: options.baseURL });
  if (!options.modelId) {
    throw new Error("Configure your AI model in Settings.");
  }
  const visionMessages = new WeakSet<ModelMessage>();
  return new ToolLoopAgent({
    id: AGENT_ID,
    model: wrapLanguageModel({
      model: provider.chat(options.modelId),
      middleware: resumeVisionFallback,
    }),
    providerOptions: reasoningProviderOptions(options.baseURL, options.effort),
    instructions,
    tools: createAgentTools(options.resumeIdRef),
    toolCallConcurrency: 1,
    prepareStep: ({ steps, messages }) => {
      const results = steps[steps.length - 1]?.staticToolResults ?? [];
      const latestChange = results.filter((result) =>
        result.toolName === "compileResume" || result.toolName === "writeResume",
      ).pop();
      if (!latestChange) return;

      const pageImages = latestChange.toolName === "compileResume"
        ? compileImages.get(latestChange.output)
        : undefined;
      const nextMessages = messages.filter((message) => !visionMessages.has(message));
      if (pageImages) {
        // Chat Completions accepts images as user inputs across both provider adapters.
        const message = resumeVisionMessage(pageImages);
        visionMessages.add(message);
        nextMessages.push(message);
      }
      return { messages: nextMessages };
    },
    stopWhen: stepCountIs(AGENT_MAX_STEPS),
    timeout: { totalMs: 600_000 },
    maxOutputTokens: 16000,
  });
}
