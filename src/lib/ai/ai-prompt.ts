import type { LanguageModelV3Text } from "@ai-sdk/provider";
import { getAiSettings } from "@/lib/config/store";
import dedent from "dedent";
import { createProvider } from "@/lib/ai/provider";

export async function extractCompanyName(message: string) {
  const { apiKey, modelId, baseURL } = await getAiSettings();
  if (!modelId) {
    throw new Error("Configure your AI model in Settings.");
  }
  const provider = createProvider({ apiKey, baseURL });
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
    maxOutputTokens: 128,
  });
  return (response.content[response.content.length - 1] as LanguageModelV3Text)
    .text;
}
