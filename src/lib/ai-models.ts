import { isOpenRouter, normalizeBaseURL, type AiSettings } from "./ai/settings";

export type AiModelEntry = {
  id: string;
  name: string;
  /** True when prompt and completion pricing are both zero on OpenRouter. */
  isFree: boolean;
};

export async function fetchModels(
  settings: Pick<AiSettings, "baseURL" | "apiKey">,
  signal?: AbortSignal,
): Promise<AiModelEntry[]> {
  const baseURL = normalizeBaseURL(settings.baseURL);
  const filters = isOpenRouter(baseURL)
    ? "?output_modalities=text&supported_parameters=tools"
    : "";
  const res = await fetch(`${baseURL}/models${filters}`, {
    headers: settings.apiKey.trim()
      ? { Authorization: `Bearer ${settings.apiKey.trim()}` }
      : {},
    signal,
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(
      `Could not load models (${res.status}): ${body.slice(0, 160)}`,
    );
  }

  const json = (await res.json()) as {
    data?: Array<{
      id: string;
      name?: string;
      pricing?: { prompt?: string; completion?: string };
    }>;
  };
  if (!Array.isArray(json.data)) {
    throw new Error("The endpoint did not return a model list. Enter a model ID manually.");
  }
  return json.data.filter((row) => row && typeof row.id === "string").map((row) => ({
    id: row.id,
    name: typeof row.name === "string" ? row.name.trim() || row.id : row.id,
    isFree: isFreeModelPricing(row.pricing),
  }));
}

function isFreeModelPricing(
  pricing: { prompt?: string; completion?: string } | undefined,
): boolean {
  if (!pricing) return false;
  const prompt = Number.parseFloat(pricing.prompt ?? "1");
  const completion = Number.parseFloat(pricing.completion ?? "1");
  return prompt === 0 && completion === 0;
}

/** Optional access check; custom endpoints may omit model discovery. */
export async function testConnection(settings: AiSettings, signal?: AbortSignal): Promise<void> {
  const baseURL = normalizeBaseURL(settings.baseURL);
  if (!isOpenRouter(baseURL)) {
    await fetchModels(settings, signal);
    return;
  }
  const trimmed = settings.apiKey.trim();
  if (!trimmed) {
    throw new Error("API key is required.");
  }

  const res = await fetch(`${baseURL}/key`, {
    headers: {
      Authorization: `Bearer ${trimmed}`,
    },
    signal,
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(
      res.status === 401
        ? "Invalid API key or unauthorized."
        : `Could not verify key (${res.status}): ${body.slice(0, 160)}`,
    );
  }
}

export function groupModelsByProvider(
  models: AiModelEntry[],
): { provider: string; models: AiModelEntry[] }[] {
  const map = new Map<string, AiModelEntry[]>();
  for (const m of models) {
    const provider = m.id.includes("/")
      ? m.id.slice(0, m.id.indexOf("/"))
      : "other";
    if (!map.has(provider)) map.set(provider, []);
    map.get(provider)!.push(m);
  }
  for (const list of map.values()) {
    list.sort((a, b) => a.name.localeCompare(b.name));
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([provider, list]) => ({ provider, models: list }));
}
