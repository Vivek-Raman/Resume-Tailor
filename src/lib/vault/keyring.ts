import {
  getPassword,
  setPassword,
  deletePassword,
} from "tauri-plugin-keyring-api";
import {
  KEYRING_SERVICE,
  KEY_OPENROUTER_API_KEY,
  KEY_OPENROUTER_API_KEY_CONFIGURED,
  KEY_OPENROUTER_SELECTED_MODEL,
} from "./keyring-constants";

export async function getKeyringValue(
  key: string,
): Promise<string | null> {
  try {
    return await getPassword(KEYRING_SERVICE, key);
  } catch {
    return null;
  }
}

export async function setKeyringValue(
  key: string,
  value: string,
): Promise<void> {
  await setPassword(KEYRING_SERVICE, key, value);
}

async function deleteKeyringValue(key: string): Promise<void> {
  try {
    await deletePassword(KEYRING_SERVICE, key);
  } catch {
  }
}

const CONFIGURED_FLAG = "1";

export async function getOpenRouterApiKey(): Promise<string | null> {
  return getKeyringValue(KEY_OPENROUTER_API_KEY);
}

export async function setOpenRouterApiKey(apiKey: string): Promise<void> {
  await setKeyringValue(KEY_OPENROUTER_API_KEY, apiKey);
  await setKeyringValue(KEY_OPENROUTER_API_KEY_CONFIGURED, CONFIGURED_FLAG);
}

export async function openRouterApiKeyConfigured(): Promise<boolean> {
  const raw = await getKeyringValue(KEY_OPENROUTER_API_KEY_CONFIGURED);
  return raw === CONFIGURED_FLAG;
}

export async function getOpenRouterSelectedModel(): Promise<string | null> {
  return getKeyringValue(KEY_OPENROUTER_SELECTED_MODEL);
}

export async function setOpenRouterSelectedModel(
  model: string,
): Promise<void> {
  await setKeyringValue(KEY_OPENROUTER_SELECTED_MODEL, model);
}

export async function resetOpenRouterSettings(): Promise<void> {
  await deleteKeyringValue(KEY_OPENROUTER_API_KEY);
  await deleteKeyringValue(KEY_OPENROUTER_API_KEY_CONFIGURED);
  await deleteKeyringValue(KEY_OPENROUTER_SELECTED_MODEL);
}
