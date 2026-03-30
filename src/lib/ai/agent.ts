import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { stepCountIs, ToolLoopAgent } from "ai";
import dedent from "dedent";

const AGENT_ID = "resume-tailor" as const;
const AGENT_INSTRUCTIONS = dedent`
  You are a resume tailoring assistant.
  Help the user align their resume with job descriptions clearly and honestly.
  Prefer concise, actionable edits.
  `.trim();
const AGENT_MAX_STEPS = 20;

export function createAgentTools(): Record<string, never> {
  return {};
}

export type CreateAgentOptions = {
  apiKey: string;
  modelId: string;
};

export function createAgent(
  options: CreateAgentOptions,
): ToolLoopAgent<never, Record<string, never>> {
  const provider = createOpenRouter({
    apiKey: options.apiKey.trim(),
    headers: {
      "X-Title": "Resume Tailor",
      Referer: "https://resumetailor.vivekraman.dev/",
    },
  });
  return new ToolLoopAgent({
    id: AGENT_ID,
    model: provider.chat(options.modelId),
    instructions: AGENT_INSTRUCTIONS,
    tools: createAgentTools(),
    stopWhen: stepCountIs(AGENT_MAX_STEPS),
    headers: {
      "X-Title": "Resume Tailor",
      Referer: "https://resumetailor.vivekraman.dev/",
    },
  });
}
