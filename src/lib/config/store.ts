import { LazyStore } from "@tauri-apps/plugin-store";
import {
  KEY_OPENROUTER_API_KEY,
  KEY_OPENROUTER_API_KEY_CONFIGURED,
  KEY_OPENROUTER_SELECTED_MODEL,
} from "./store-constants";

/** Persisted under the app data directory (see Tauri Store plugin). */
const store = new LazyStore("openrouter-settings.json", {
  defaults: {},
  autoSave: true,
});

export async function getStoreValue(key: string): Promise<string | null> {
  try {
    const v = await store.get<string>(key);
    if (v === undefined || v === null) return null;
    return typeof v === "string" ? v : null;
  } catch {
    return null;
  }
}

export async function setStoreValue(
  key: string,
  value: string,
): Promise<void> {
  await store.set(key, value);
}

async function deleteStoreValue(key: string): Promise<void> {
  try {
    await store.delete(key);
  } catch {
  }
}

const CONFIGURED_FLAG = "1";

export async function getOpenRouterApiKey(): Promise<string | null> {
  return getStoreValue(KEY_OPENROUTER_API_KEY);
}

export async function setOpenRouterApiKey(apiKey: string): Promise<void> {
  await setStoreValue(KEY_OPENROUTER_API_KEY, apiKey);
  await setStoreValue(KEY_OPENROUTER_API_KEY_CONFIGURED, CONFIGURED_FLAG);
}

export async function openRouterApiKeyConfigured(): Promise<boolean> {
  const raw = await getStoreValue(KEY_OPENROUTER_API_KEY_CONFIGURED);
  return raw === CONFIGURED_FLAG;
}

export async function getOpenRouterSelectedModel(): Promise<string | null> {
  return getStoreValue(KEY_OPENROUTER_SELECTED_MODEL);
}

export async function setOpenRouterSelectedModel(
  model: string,
): Promise<void> {
  await setStoreValue(KEY_OPENROUTER_SELECTED_MODEL, model);
}

export async function resetOpenRouterSettings(): Promise<void> {
  await deleteStoreValue(KEY_OPENROUTER_API_KEY);
  await deleteStoreValue(KEY_OPENROUTER_API_KEY_CONFIGURED);
  await deleteStoreValue(KEY_OPENROUTER_SELECTED_MODEL);
}
