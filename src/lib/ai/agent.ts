import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { stepCountIs, tool, ToolLoopAgent } from "ai";
import dedent from "dedent";
import { z } from "zod";
import { readTextFileInDocs, writeTextFileInDocs } from "@/lib/fs";

const AGENT_ID = "resume-tailor" as const;
const AGENT_INSTRUCTIONS = dedent`
  You are a resume tailoring assistant.
  Help the user align their resume with job descriptions clearly and honestly.
  Prefer concise, actionable edits.
  Use the available tools to read the persona document and the resume,
  and to write updates to the resume as you see fit.

  Do not alter the number of points too much.
  Feel free to alter sections in the resume to make it more relevant to the job description.
  Feel free to remove projects or add different projects from the persona document to match the JD better.

  Be concise when communicating with the user. Summarize changes. Ask questions if needed.
  `.trim();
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
          .describe("The full LaTeX content to write to main.tex"),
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
  };
}

export type CreateAgentOptions = {
  apiKey: string;
  modelId: string;
  resumeIdRef: ResumeIdRef;
};

export function createAgent(options: CreateAgentOptions) {
  const provider = createOpenRouter({
    apiKey: options.apiKey.trim(),
    headers: {
      "HTTP-Referer": "https://resumetailor.vivekraman.dev/",
      "X-OpenRouter-Title": "Resume Tailor",
      "X-OpenRouter-Categories": "writing-assistant",
    },
  });
  return new ToolLoopAgent({
    id: AGENT_ID,
    model: provider.chat(options.modelId),
    instructions: AGENT_INSTRUCTIONS,
    tools: createAgentTools(options.resumeIdRef),
    stopWhen: stepCountIs(AGENT_MAX_STEPS),
    headers: {
      "HTTP-Referer": "https://resumetailor.vivekraman.dev/",
      "X-OpenRouter-Title": "Resume Tailor",
      "X-OpenRouter-Categories": "writing-assistant",
    },
  });
}
