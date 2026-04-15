/** Default API base; matches `@openrouter/ai-sdk-provider` when `baseURL` is omitted. */
export const OPENROUTER_API_BASE = "https://openrouter.ai/api/v1";

export type OpenRouterModelEntry = {
  id: string;
  name: string;
  /** True when prompt and completion pricing are both zero on OpenRouter. */
  isFree: boolean;
};

/**
 * Public model catalog (no auth). IDs are valid for
 * `createOpenRouter({ apiKey })` from `@openrouter/ai-sdk-provider`.
 */
export async function fetchOpenRouterModels(): Promise<OpenRouterModelEntry[]> {
  const url = `${OPENROUTER_API_BASE}/models?output_modalities=text&supported_parameters=tools`;
  const res = await fetch(url);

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
  const rows = json.data ?? [];
  return rows.map((row) => ({
    id: row.id,
    name: row.name?.trim() || row.id,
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

/** Validates an API key (authenticated). */
export async function verifyOpenRouterApiKey(apiKey: string): Promise<void> {
  const trimmed = apiKey.trim();
  if (!trimmed) {
    throw new Error("API key is required.");
  }

  const res = await fetch(`${OPENROUTER_API_BASE}/key`, {
    headers: {
      Authorization: `Bearer ${trimmed}`,
    },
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
  models: OpenRouterModelEntry[],
): { provider: string; models: OpenRouterModelEntry[] }[] {
  const map = new Map<string, OpenRouterModelEntry[]>();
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
