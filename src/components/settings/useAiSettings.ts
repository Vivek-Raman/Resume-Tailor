import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getAiSettings, resetAiSettings, saveAiSettings } from "@/lib/config/store";
import { queryKeys } from "@/lib/query-keys";
import { fetchModels, testConnection } from "@/lib/ai-models";
import {
  DEFAULT_AI_BASE_URL,
  isAiConfigured,
  isOpenRouter,
  normalizeBaseURL,
  type AiSettings,
} from "@/lib/ai/settings";
import { notifyError } from "@/lib/notify-error";

const emptySettings: AiSettings = {
  baseURL: DEFAULT_AI_BASE_URL,
  apiKey: "",
  modelId: "",
};

/** Used only by AiSettingsProvider. */
export function useAiSettingsState() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [settings, setSettings] = useState(emptySettings);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [apiKeySaved, setApiKeySaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [modelPickerOpen, setModelPickerOpen] = useState(false);
  const [keyRevision, setKeyRevision] = useState(0);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [connectionVerified, setConnectionVerified] = useState(false);
  const connectionRequest = useRef<AbortController | null>(null);

  let normalizedURL = "";
  let endpointError: string | null = null;
  try {
    normalizedURL = normalizeBaseURL(settings.baseURL);
  } catch (err) {
    endpointError = err instanceof Error ? err.message : "Invalid API base URL.";
  }

  const modelsQuery = useQuery({
    queryKey: queryKeys.ai.models(normalizedURL, keyRevision),
    queryFn: ({ signal }) => fetchModels(settings, signal),
    enabled: modelPickerOpen && !loading && Boolean(normalizedURL),
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });

  useEffect(() => {
    let cancelled = false;
    void getAiSettings().then((saved) => {
      if (cancelled) return;
      setSettings(saved);
      setApiKeySaved(Boolean(saved.apiKey.trim()));
      queryClient.setQueryData(queryKeys.ai.configured(), isAiConfigured(saved));
      queryClient.setQueryData(queryKeys.ai.chatCredentials(), saved);
    }).catch((err: unknown) => {
      if (cancelled) return;
      const message = err instanceof Error ? err.message : "Could not load saved settings.";
      setLoadError(message);
      notifyError(message);
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
      connectionRequest.current?.abort();
      connectionRequest.current = null;
    };
  }, [queryClient]);

  function clearFeedback() {
    connectionRequest.current?.abort();
    connectionRequest.current = null;
    setVerifyLoading(false);
    setVerifyError(null);
    setConnectionVerified(false);
    setSaveError(null);
    setSaveMessage(null);
  }

  function onBaseURLChange(value: string) {
    clearFeedback();
    let sameEndpoint = value.trim() === settings.baseURL.trim();
    try {
      sameEndpoint = normalizeBaseURL(value) === normalizeBaseURL(settings.baseURL);
    } catch {
      // An incomplete URL is a change too. Never carry a key to a new endpoint.
    }
    setSettings({
      baseURL: value,
      apiKey: sameEndpoint ? settings.apiKey : "",
      modelId: sameEndpoint ? settings.modelId : "",
    });
    if (!sameEndpoint) setApiKeySaved(false);
    setKeyRevision((revision) => revision + 1);
  }

  function onApiKeyInputChange(value: string) {
    clearFeedback();
    setSettings({ ...settings, apiKey: value });
    setApiKeySaved(false);
    setKeyRevision((revision) => revision + 1);
  }

  async function handleTestConnection() {
    clearFeedback();
    const controller = new AbortController();
    connectionRequest.current = controller;
    setVerifyLoading(true);
    const timeout = setTimeout(() => controller.abort(), 15_000);
    try {
      await testConnection(settings, controller.signal);
      if (connectionRequest.current === controller) setConnectionVerified(true);
    } catch (err) {
      if (connectionRequest.current !== controller) return;
      setVerifyError(controller.signal.aborted
        ? "Connection test timed out. You can still save and try a request."
        : err instanceof Error ? err.message : "Could not connect to the endpoint.");
    } finally {
      clearTimeout(timeout);
      if (connectionRequest.current === controller) {
        connectionRequest.current = null;
        setVerifyLoading(false);
      }
    }
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setSaveError(null);
    setSaveMessage(null);
    setSaving(true);
    try {
      const normalized = {
        baseURL: normalizeBaseURL(settings.baseURL),
        apiKey: settings.apiKey.trim(),
        modelId: settings.modelId.trim(),
      };
      if (!isAiConfigured(normalized)) {
        throw new Error(normalized.modelId
          ? "Enter an API key for OpenRouter."
          : "Enter or select a model ID.");
      }
      await saveAiSettings(normalized);
      queryClient.setQueryData(queryKeys.ai.chatCredentials(), normalized);
      queryClient.setQueryData(queryKeys.ai.configured(), true);
      await queryClient.invalidateQueries({ queryKey: queryKeys.aiRoot });
      navigate("/", { replace: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not save settings.";
      setSaveError(message);
      notifyError(message);
    } finally {
      setSaving(false);
    }
  }

  async function handleResetConfirm() {
    clearFeedback();
    setSaving(true);
    try {
      await resetAiSettings();
      setSettings(emptySettings);
      setApiKeySaved(false);
      setKeyRevision((revision) => revision + 1);
      setModelPickerOpen(false);
      queryClient.setQueryData(queryKeys.ai.chatCredentials(), emptySettings);
      queryClient.setQueryData(queryKeys.ai.configured(), false);
      await queryClient.invalidateQueries({ queryKey: queryKeys.aiRoot });
      setSaveMessage("AI settings were reset.");
      setResetDialogOpen(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not reset settings.";
      setSaveError(message);
      notifyError(message);
    } finally {
      setSaving(false);
    }
  }

  return {
    loading,
    loadError,
    baseURL: settings.baseURL,
    onBaseURLChange,
    endpointError,
    isOpenRouterEndpoint: isOpenRouter(settings.baseURL),
    apiKeySaved,
    apiKeyInput: settings.apiKey,
    onApiKeyInputChange,
    selectedModel: settings.modelId,
    setSelectedModel: (modelId: string) => {
      setSettings({ ...settings, modelId });
      setSaveError(null);
      setSaveMessage(null);
    },
    saving,
    saveError,
    saveMessage,
    resetDialogOpen,
    setResetDialogOpen,
    models: modelsQuery.data ?? [],
    modelsLoading: modelPickerOpen && modelsQuery.isFetching,
    modelsError: modelsQuery.error?.message ?? endpointError,
    modelPickerOpen,
    handleModelPickerOpenChange: setModelPickerOpen,
    verifyLoading,
    verifyError,
    connectionVerified,
    handleTestConnection,
    handleSave,
    handleResetConfirm,
    canSubmitAiSettings: !loadError && isAiConfigured(settings),
  };
}
