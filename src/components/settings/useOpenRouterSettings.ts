import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useReducer, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  getOpenRouterApiKey,
  getOpenRouterSelectedModel,
  openRouterApiKeyConfigured,
  resetOpenRouterSettings,
  setOpenRouterApiKey,
  setOpenRouterSelectedModel,
} from "@/lib/vault/keyring";
import { queryKeys } from "@/lib/query-keys";
import {
  fetchOpenRouterModels,
  verifyOpenRouterApiKey,
} from "@/lib/openrouter-models";
import { normalizeError, notifyError } from "@/lib/notify-error";

type ModelsKeySource = "none" | "stored" | "input";

type OpenRouterSettingsState = {
  boot: { loading: boolean; error: string | null };
  form: {
    apiKeySaved: boolean;
    selectedModel: string;
    apiKeyInput: string;
  };
  feedback: {
    saving: boolean;
    saveError: string | null;
    saveMessage: string | null;
  };
  resetDialogOpen: boolean;
  keyFlow: {
    modelsKeySource: ModelsKeySource;
    verifiedInputKey: string | null;
    verifyLoading: boolean;
    verifyError: string | null;
  };
  picker: {
    open: boolean;
  };
};

const initialState: OpenRouterSettingsState = {
  boot: { loading: true, error: null },
  form: { apiKeySaved: false, selectedModel: "", apiKeyInput: "" },
  feedback: { saving: false, saveError: null, saveMessage: null },
  resetDialogOpen: false,
  keyFlow: {
    modelsKeySource: "none",
    verifiedInputKey: null,
    verifyLoading: false,
    verifyError: null,
  },
  picker: { open: false },
};

type Action =
  | { type: "boot/start" }
  | {
      type: "boot/done";
      apiKeySaved: boolean;
      selectedModel: string;
      apiKeyInput: string;
      modelsKeySource: ModelsKeySource;
    }
  | { type: "boot/error"; message: string }
  | { type: "form/setSelectedModel"; value: string }
  | { type: "form/apiKeyInput"; value: string }
  | { type: "feedback/clearSave" }
  | { type: "feedback/saveError"; message: string | null }
  | { type: "feedback/saveMessage"; message: string | null }
  | { type: "feedback/saving"; saving: boolean }
  | { type: "resetDialog"; open: boolean }
  | { type: "picker/open"; open: boolean }
  | { type: "verify/pending"; pending: boolean }
  | { type: "verify/error"; message: string | null }
  | { type: "verify/success"; key: string }
  | { type: "verify/resetKeyFlow" }
  | { type: "save/keyPersisted" }
  | { type: "reset/afterKeychainClear" };

function reducer(
  state: OpenRouterSettingsState,
  action: Action,
): OpenRouterSettingsState {
  switch (action.type) {
    case "boot/start":
      return {
        ...state,
        boot: { loading: true, error: null },
      };
    case "boot/done":
      return {
        ...state,
        boot: { loading: false, error: null },
        form: {
          ...state.form,
          apiKeySaved: action.apiKeySaved,
          selectedModel: action.selectedModel,
          apiKeyInput: action.apiKeyInput,
        },
        keyFlow: {
          ...state.keyFlow,
          modelsKeySource: action.modelsKeySource,
          verifiedInputKey: null,
        },
      };
    case "boot/error":
      return {
        ...state,
        boot: { loading: false, error: action.message },
      };
    case "form/setSelectedModel":
      return {
        ...state,
        form: { ...state.form, selectedModel: action.value },
      };
    case "form/apiKeyInput": {
      const value = action.value;
      const trimmed = value.trim();
      const { keyFlow } = state;
      const nextFlow = { ...keyFlow, verifyError: null };

      if (keyFlow.modelsKeySource === "stored") {
        return {
          ...state,
          form: { ...state.form, apiKeyInput: value },
          keyFlow: {
            ...nextFlow,
            modelsKeySource: "none",
            verifiedInputKey: null,
          },
        };
      }
      if (
        keyFlow.modelsKeySource === "input" &&
        keyFlow.verifiedInputKey &&
        trimmed !== keyFlow.verifiedInputKey
      ) {
        return {
          ...state,
          form: { ...state.form, apiKeyInput: value },
          keyFlow: {
            ...nextFlow,
            modelsKeySource: "none",
            verifiedInputKey: null,
          },
        };
      }
      return {
        ...state,
        form: { ...state.form, apiKeyInput: value },
        keyFlow: nextFlow,
      };
    }
    case "feedback/clearSave":
      return {
        ...state,
        feedback: { ...state.feedback, saveError: null, saveMessage: null },
      };
    case "feedback/saveError":
      return {
        ...state,
        feedback: { ...state.feedback, saveError: action.message },
      };
    case "feedback/saveMessage":
      return {
        ...state,
        feedback: { ...state.feedback, saveMessage: action.message },
      };
    case "feedback/saving":
      return {
        ...state,
        feedback: { ...state.feedback, saving: action.saving },
      };
    case "resetDialog":
      return { ...state, resetDialogOpen: action.open };
    case "picker/open":
      return { ...state, picker: { open: action.open } };
    case "verify/pending":
      return {
        ...state,
        keyFlow: { ...state.keyFlow, verifyLoading: action.pending },
      };
    case "verify/error":
      return {
        ...state,
        keyFlow: { ...state.keyFlow, verifyError: action.message },
      };
    case "verify/success":
      return {
        ...state,
        keyFlow: {
          ...state.keyFlow,
          modelsKeySource: "input",
          verifiedInputKey: action.key,
          verifyError: null,
        },
      };
    case "verify/resetKeyFlow":
      return {
        ...state,
        keyFlow: {
          ...state.keyFlow,
          modelsKeySource: "none",
          verifiedInputKey: null,
        },
      };
    case "save/keyPersisted":
      return {
        ...state,
        form: {
          ...state.form,
          apiKeySaved: true,
          apiKeyInput: "",
        },
        keyFlow: {
          ...state.keyFlow,
          modelsKeySource: "stored",
          verifiedInputKey: null,
        },
      };
    case "reset/afterKeychainClear":
      return {
        ...state,
        form: {
          ...state.form,
          apiKeySaved: false,
          selectedModel: "",
          apiKeyInput: "",
        },
        keyFlow: {
          ...state.keyFlow,
          modelsKeySource: "none",
          verifiedInputKey: null,
        },
      };
    default:
      return state;
  }
}

/** Used only by `OpenRouterSettingsProvider`. UI should call `useOpenRouterSettings` from `OpenRouterSettingsContext`. */
export function useOpenRouterSettingsState() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [state, dispatch] = useReducer(reducer, initialState);

  const { boot, form, feedback, keyFlow, picker } = state;

  const lastModelsErrorToastRef = useRef<string | null>(null);

  const modelsQuery = useQuery({
    queryKey: queryKeys.openrouter.models(),
    queryFn: fetchOpenRouterModels,
    enabled: picker.open,
    staleTime: 5 * 60_000,
  });

  const refresh = useCallback(async () => {
    dispatch({ type: "boot/start" });
    try {
      const [configured, model, savedKey] = await Promise.all([
        openRouterApiKeyConfigured(),
        getOpenRouterSelectedModel(),
        getOpenRouterApiKey(),
      ]);
      const trimmedSaved = savedKey?.trim() ?? "";
      const apiKeyInput = trimmedSaved && savedKey ? savedKey : "";
      const modelsKeySource: ModelsKeySource =
        configured && trimmedSaved ? "stored" : "none";
      queryClient.setQueryData(queryKeys.openrouter.apiKeyConfigured(), configured);
      queryClient.setQueryData(queryKeys.openrouter.chatCredentials(), {
        apiKey: savedKey,
        modelId: model,
      });
      dispatch({
        type: "boot/done",
        apiKeySaved: configured,
        selectedModel: model ?? "",
        apiKeyInput,
        modelsKeySource,
      });
    } catch (e) {
      const message =
        e instanceof Error ? e.message : "Could not load saved settings.";
      dispatch({ type: "boot/error", message });
      notifyError(message);
    }
  }, [queryClient]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!picker.open || !modelsQuery.isError) {
      lastModelsErrorToastRef.current = null;
      return;
    }
    const err = modelsQuery.error;
    if (!err) return;
    const msg = normalizeError(err, "Could not load models.");
    if (lastModelsErrorToastRef.current === msg) return;
    lastModelsErrorToastRef.current = msg;
    notifyError(msg);
  }, [picker.open, modelsQuery.isError, modelsQuery.error]);

  function onApiKeyInputChange(value: string) {
    queryClient.removeQueries({ queryKey: queryKeys.openrouter.models() });
    dispatch({ type: "form/apiKeyInput", value });
  }

  async function handleVerifyKey() {
    const trimmed = form.apiKeyInput.trim();
    dispatch({ type: "verify/error", message: null });
    dispatch({ type: "feedback/saveMessage", message: null });
    if (!trimmed) {
      const message = "Enter your API key first.";
      dispatch({ type: "verify/error", message });
      notifyError(message);
      return;
    }
    dispatch({ type: "verify/pending", pending: true });
    try {
      await verifyOpenRouterApiKey(trimmed);
      dispatch({ type: "verify/success", key: trimmed });
    } catch (err) {
      dispatch({ type: "verify/resetKeyFlow" });
      const message =
        err instanceof Error ? err.message : "Could not verify API key.";
      dispatch({ type: "verify/error", message });
      notifyError(message);
    } finally {
      dispatch({ type: "verify/pending", pending: false });
    }
  }

  function handleModelPickerOpenChange(open: boolean) {
    dispatch({ type: "picker/open", open });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    dispatch({ type: "feedback/clearSave" });
    dispatch({ type: "feedback/saving", saving: true });
    try {
      const trimmedModel = form.selectedModel.trim();
      if (!trimmedModel) {
        const message = "Select a model.";
        dispatch({ type: "feedback/saveError", message });
        notifyError(message);
        return;
      }

      const trimmedKey = form.apiKeyInput.trim();
      if (trimmedKey) {
        if (keyFlow.modelsKeySource === "stored") {
          // Key loaded from keychain; already persisted.
        } else if (
          keyFlow.verifiedInputKey !== trimmedKey ||
          keyFlow.modelsKeySource !== "input"
        ) {
          const message = "Verify your API key before saving.";
          dispatch({ type: "feedback/saveError", message });
          notifyError(message);
          return;
        } else {
          await setOpenRouterApiKey(trimmedKey);
          dispatch({ type: "save/keyPersisted" });
        }
      } else if (!form.apiKeySaved) {
        const message =
          "Enter and verify an API key, or use a key already saved on this device.";
        dispatch({ type: "feedback/saveError", message });
        notifyError(message);
        return;
      }

      await setOpenRouterSelectedModel(trimmedModel);

      await queryClient.invalidateQueries({ queryKey: queryKeys.openrouterRoot });
      navigate("/", { replace: true });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not save settings.";
      dispatch({ type: "feedback/saveError", message });
      notifyError(message);
    } finally {
      dispatch({ type: "feedback/saving", saving: false });
    }
  }

  const trimmedKey = form.apiKeyInput.trim();
  const trimmedModel = form.selectedModel.trim();
  const apiKeyNeedsVerify =
    Boolean(trimmedKey) &&
    keyFlow.modelsKeySource !== "stored" &&
    (keyFlow.verifiedInputKey !== trimmedKey ||
      keyFlow.modelsKeySource !== "input");
  /** Current input matches verify or is the device-stored key (drives the key section hint). */
  const apiKeyVerified =
    Boolean(trimmedKey) &&
    (keyFlow.modelsKeySource === "stored" ||
      (keyFlow.modelsKeySource === "input" &&
        keyFlow.verifiedInputKey === trimmedKey));
  const canSubmitOpenRouterSettings =
    Boolean(trimmedModel) &&
    !apiKeyNeedsVerify &&
    (trimmedKey || form.apiKeySaved);

  async function handleResetConfirm() {
    dispatch({ type: "feedback/clearSave" });
    dispatch({ type: "feedback/saving", saving: true });
    try {
      await resetOpenRouterSettings();
      dispatch({ type: "reset/afterKeychainClear" });
      await queryClient.invalidateQueries({ queryKey: queryKeys.openrouterRoot });
      dispatch({
        type: "feedback/saveMessage",
        message: "OpenRouter settings were reset.",
      });
      dispatch({ type: "resetDialog", open: false });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not reset settings.";
      dispatch({ type: "feedback/saveError", message });
      notifyError(message);
    } finally {
      dispatch({ type: "feedback/saving", saving: false });
    }
  }

  const models = modelsQuery.data ?? [];
  const modelsLoading = picker.open && modelsQuery.isLoading;
  const modelsError =
    modelsQuery.error instanceof Error
      ? modelsQuery.error.message
      : modelsQuery.error
        ? String(modelsQuery.error)
        : null;

  return {
    loading: boot.loading,
    loadError: boot.error,
    apiKeySaved: form.apiKeySaved,
    selectedModel: form.selectedModel,
    setSelectedModel: (value: string) =>
      dispatch({ type: "form/setSelectedModel", value }),
    apiKeyInput: form.apiKeyInput,
    saving: feedback.saving,
    saveError: feedback.saveError,
    saveMessage: feedback.saveMessage,
    resetDialogOpen: state.resetDialogOpen,
    setResetDialogOpen: (open: boolean) =>
      dispatch({ type: "resetDialog", open }),
    models,
    modelsLoading,
    modelsError,
    modelPickerOpen: picker.open,
    handleModelPickerOpenChange,
    verifyLoading: keyFlow.verifyLoading,
    verifyError: keyFlow.verifyError,
    onApiKeyInputChange,
    handleVerifyKey,
    handleSave,
    handleResetConfirm,
    canSubmitOpenRouterSettings,
    apiKeyNeedsVerify,
    apiKeyVerified,
  };
}
