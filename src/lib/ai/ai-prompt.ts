import type { LanguageModelV3Text } from "@ai-sdk/provider";
import {
  getOpenRouterApiKey,
  getOpenRouterSelectedModel,
} from "@/lib/config/store";
import dedent from "dedent";
import { createProvider, createProviderHeaders } from "@/lib/ai/provider";

export async function extractCompanyName(message: string) {
  const [apiKey, modelId] = await Promise.all([
    getOpenRouterApiKey(),
    getOpenRouterSelectedModel(),
  ]);
  if (!modelId) {
    throw new Error("Configure your OpenRouter model in Settings.");
  }
  const provider = createProvider({ apiKey });
  const model = provider.chat(modelId);
  const response = await model.doGenerate({
    prompt: [
      {
        role: "system",
        content: dedent`
          You must determine the company name from the given job description.
          Do not return any other text than the company name.
          If there is not enough information to determine the company name, return "Unknown".
          Do not ask any questions, just return the company name.
          `,
      },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: message,
          },
        ],
      },
    ],
    headers: createProviderHeaders(),
    maxOutputTokens: 128,
  });
  return (response.content[response.content.length - 1] as LanguageModelV3Text)
    .text;
}
