import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type { LanguageModelV4CallOptions } from "@ai-sdk/provider";
import { isOpenRouter, normalizeBaseURL, type ReasoningEffort } from "./settings";

type CreateProviderOptions = {
  apiKey: string | null;
  baseURL: string;
};

export function reasoningProviderOptions(
  baseURL: string,
  effort: ReasoningEffort | undefined,
): LanguageModelV4CallOptions["providerOptions"] {
  if (!effort || effort === "default") return;
  return isOpenRouter(baseURL)
    ? { openrouter: { reasoning: { effort } } }
    : { openaiCompatible: { reasoningEffort: effort } };
}

export function createProvider({ apiKey, baseURL }: CreateProviderOptions) {
  const trimmedKey = apiKey?.trim() ?? "";
  const normalizedURL = normalizeBaseURL(baseURL);
  if (isOpenRouter(normalizedURL)) {
    if (!trimmedKey) {
      throw new Error("Configure your OpenRouter API key in Settings.");
    }
    return createOpenRouter({
      baseURL: normalizedURL,
      apiKey: trimmedKey,
      headers: createProviderHeaders(),
    });
  }
  const provider = createOpenAICompatible({
    name: "openai-compatible",
    baseURL: normalizedURL,
    apiKey: trimmedKey || undefined,
  });
  return { chat: provider.chatModel };
}

export function createProviderHeaders() {
  return {
    "HTTP-Referer": "https://resumetailor.vivekraman.dev/",
    "X-OpenRouter-Title": "Resume Tailor",
    "X-OpenRouter-Categories": "writing-assistant",
  };
}
