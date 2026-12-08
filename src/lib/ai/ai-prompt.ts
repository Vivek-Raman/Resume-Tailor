import { generateText, type ModelMessage } from "ai";
import { createProvider } from "./provider";
import type { AiSettings } from "./settings";

export async function extractCompanyName(messages: ModelMessage[], settings: AiSettings) {
  const result = await generateText({
    model: createProvider(settings).chat(settings.modelId),
    system: 'Identify the company in the job description, including any attached images. Return only the company name, or "Unknown" if the company is unclear.',
    messages,
    maxOutputTokens: 128,
  });
  return result.text.trim() || "Unknown";
}
