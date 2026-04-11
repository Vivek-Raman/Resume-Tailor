import { createOpenRouter } from "@openrouter/ai-sdk-provider";

type CreateProviderOptions = {
  apiKey: string | null;
};

export function createProvider({ apiKey }: CreateProviderOptions) {
  const trimmedKey = apiKey?.trim() ?? "";

  if (!trimmedKey) {
    throw new Error("Configure your OpenRouter API key and model in Settings.");
  }
  return createOpenRouter({
    apiKey: trimmedKey,
    headers: createProviderHeaders(),
  });
}

export function createProviderHeaders() {
  return {
    "HTTP-Referer": "https://resumetailor.vivekraman.dev/",
    "X-OpenRouter-Title": "Resume Tailor",
    "X-OpenRouter-Categories": "writing-assistant",
  };
}
