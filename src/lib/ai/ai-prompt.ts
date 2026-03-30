import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import type { LanguageModelV3Text } from "@ai-sdk/provider";
import {
  getOpenRouterApiKey,
  getOpenRouterSelectedModel,
} from "@/lib/vault/keyring";
import dedent from "dedent";

export async function extractCompanyName(message: string) {
  const [apiKey, modelId] = await Promise.all([
    getOpenRouterApiKey(),
    getOpenRouterSelectedModel(),
  ]);
  const trimmedKey = apiKey?.trim() ?? "";
  const trimmedModel = modelId?.trim() ?? "";
  if (!trimmedKey || !trimmedModel) {
    throw new Error(
      "Configure your OpenRouter API key and model in Settings before tailoring.",
    );
  }

  const provider = createOpenRouter({
    apiKey: trimmedKey,
    headers: {
      "X-Title": "Resume Tailor",
      Referer: "https://resumetailor.vivekraman.dev/",
    },
  });
  const model = provider.chat(trimmedModel);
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
  });
  return (response.content[response.content.length - 1] as LanguageModelV3Text)
    .text;
}
