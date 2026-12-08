export const DEFAULT_AI_BASE_URL = "https://openrouter.ai/api/v1";

export const reasoningEffortLabels = {
  default: "Default",
  low: "Low",
  medium: "Medium",
  high: "High",
} as const;

export type ReasoningEffort = keyof typeof reasoningEffortLabels;

export type AiSettings = {
  baseURL: string;
  apiKey: string;
  modelId: string;
};

export function normalizeBaseURL(value: string): string {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error("Enter a valid API base URL, including http:// or https://.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("The API base URL must use http:// or https://.");
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new Error("Use a base URL without credentials, query parameters, or a fragment.");
  }
  const baseURL = url.toString().replace(/\/+$/, "");
  if (/\/(chat\/completions|responses|models)$/.test(baseURL)) {
    throw new Error("Enter the API base URL without /chat/completions, /responses, or /models.");
  }
  return baseURL;
}

export function isOpenRouter(baseURL: string): boolean {
  try {
    return normalizeBaseURL(baseURL) === DEFAULT_AI_BASE_URL;
  } catch {
    return false;
  }
}

export function isAiConfigured(settings: AiSettings): boolean {
  try {
    normalizeBaseURL(settings.baseURL);
    return Boolean(
      settings.modelId.trim() &&
      (!isOpenRouter(settings.baseURL) || settings.apiKey.trim()),
    );
  } catch {
    return false;
  }
}
