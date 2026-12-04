import { appLifecycle } from "@/lib/app-lifecycle";
import { LazyStore } from "@tauri-apps/plugin-store";
import {
  KEY_AI_SETTINGS,
  KEY_OPENROUTER_API_KEY,
  KEY_OPENROUTER_API_KEY_CONFIGURED,
  KEY_OPENROUTER_SELECTED_MODEL,
} from "./store-constants";
import {
  DEFAULT_AI_BASE_URL,
  isAiConfigured,
  normalizeBaseURL,
  type AiSettings,
} from "@/lib/ai/settings";

// Keep the existing filename so saved OpenRouter configurations still load.
const store = new LazyStore("openrouter-settings.json", {
  defaults: {},
  autoSave: true,
});

export async function getAiSettings(): Promise<AiSettings> {
  const saved = await store.get<AiSettings>(KEY_AI_SETTINGS);
  if (saved) return saved;

  const [apiKey, modelId] = await Promise.all([
    store.get<string>(KEY_OPENROUTER_API_KEY),
    store.get<string>(KEY_OPENROUTER_SELECTED_MODEL),
  ]);
  return {
    baseURL: DEFAULT_AI_BASE_URL,
    apiKey: apiKey ?? "",
    modelId: modelId ?? "",
  };
}

export async function saveAiSettings(settings: AiSettings): Promise<void> {
  return appLifecycle.work("Saving AI settings", async () => {
    await store.set(KEY_AI_SETTINGS, {
      baseURL: normalizeBaseURL(settings.baseURL),
      apiKey: settings.apiKey.trim(),
      modelId: settings.modelId.trim(),
  });
  await store.save();
  });
}

export async function aiConfigured(): Promise<boolean> {
  return isAiConfigured(await getAiSettings());
}

export async function resetAiSettings(): Promise<void> {
  return appLifecycle.work("Resetting AI settings", async () => {
    for (const key of [
      KEY_AI_SETTINGS,
      KEY_OPENROUTER_API_KEY,
      KEY_OPENROUTER_API_KEY_CONFIGURED,
      KEY_OPENROUTER_SELECTED_MODEL,
    ]) {
      await store.delete(key);
    }
    await store.save();
  });
}
