import { useCallback, useEffect, useReducer } from "react";
import { useNavigate } from "react-router-dom";
import { useUser } from "@/context/UserContext";
import {
  getOpenRouterApiKey,
  getOpenRouterSelectedModel,
  openRouterApiKeyConfigured,
  resetOpenRouterSettings,
  setOpenRouterApiKey,
  setOpenRouterSelectedModel,
} from "@/lib/keyring";
import {
  fetchOpenRouterModels,
  verifyOpenRouterApiKey,
  type OpenRouterModelEntry,
} from "@/lib/openrouter-models";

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
    models: OpenRouterModelEntry[];
    loading: boolean;
    error: string | null;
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
  picker: { open: false, models: [], loading: false, error: null },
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
  | {
      type: "picker/models";
      models: OpenRouterModelEntry[];
      error: string | null;
      loading: boolean;
    }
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
        picker: { ...state.picker, models: [] },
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
          picker: { ...state.picker, models: [] },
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
          picker: { ...state.picker, models: [] },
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
      return { ...state, picker: { ...state.picker, open: action.open } };
    case "picker/models":
      return {
        ...state,
        picker: {
          ...state.picker,
          models: action.models,
          error: action.error,
          loading: action.loading,
        },
      };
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
        picker: { ...state.picker, models: [] },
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
  const { refreshApiKeyConfigured } = useUser();
  const [state, dispatch] = useReducer(reducer, initialState);

  const { boot, form, feedback, keyFlow, picker } = state;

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
      dispatch({
        type: "boot/done",
        apiKeySaved: configured,
        selectedModel: model ?? "",
        apiKeyInput,
        modelsKeySource,
      });
      await refreshApiKeyConfigured();
    } catch (e) {
      dispatch({
        type: "boot/error",
        message:
          e instanceof Error ? e.message : "Could not load saved settings.",
      });
    }
  }, [refreshApiKeyConfigured]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  function onApiKeyInputChange(value: string) {
    dispatch({ type: "form/apiKeyInput", value });
  }

  async function handleVerifyKey() {
    const trimmed = form.apiKeyInput.trim();
    dispatch({ type: "verify/error", message: null });
    dispatch({ type: "feedback/saveMessage", message: null });
    if (!trimmed) {
      dispatch({
        type: "verify/error",
        message: "Enter your API key first.",
      });
      return;
    }
    dispatch({ type: "verify/pending", pending: true });
    try {
      await verifyOpenRouterApiKey(trimmed);
      dispatch({ type: "verify/success", key: trimmed });
    } catch (err) {
      dispatch({ type: "verify/resetKeyFlow" });
      dispatch({
        type: "verify/error",
        message:
          err instanceof Error ? err.message : "Could not verify API key.",
      });
    } finally {
      dispatch({ type: "verify/pending", pending: false });
    }
  }

  async function handleModelPickerOpenChange(open: boolean) {
    dispatch({ type: "picker/open", open });
    if (!open) return;
    dispatch({ type: "picker/models", models: [], error: null, loading: true });
    try {
      const list = await fetchOpenRouterModels();
      dispatch({
        type: "picker/models",
        models: list,
        error: null,
        loading: false,
      });
    } catch (err) {
      dispatch({
        type: "picker/models",
        models: [],
        error:
          err instanceof Error ? err.message : "Could not load models.",
        loading: false,
      });
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    dispatch({ type: "feedback/clearSave" });
    dispatch({ type: "feedback/saving", saving: true });
    try {
      const trimmedModel = form.selectedModel.trim();
      if (!trimmedModel) {
        dispatch({
          type: "feedback/saveError",
          message: "Select a model.",
        });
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
          dispatch({
            type: "feedback/saveError",
            message: "Verify your API key before saving.",
          });
          return;
        } else {
          await setOpenRouterApiKey(trimmedKey);
          dispatch({ type: "save/keyPersisted" });
        }
      } else if (!form.apiKeySaved) {
        dispatch({
          type: "feedback/saveError",
          message:
            "Enter and verify an API key, or use a key already saved on this device.",
        });
        return;
      }

      await setOpenRouterSelectedModel(trimmedModel);

      await refreshApiKeyConfigured();
      navigate("/", { replace: true });
    } catch (err) {
      dispatch({
        type: "feedback/saveError",
        message:
          err instanceof Error ? err.message : "Could not save settings.",
      });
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
      await refreshApiKeyConfigured();
      dispatch({
        type: "feedback/saveMessage",
        message: "OpenRouter settings were reset.",
      });
      dispatch({ type: "resetDialog", open: false });
    } catch (err) {
      dispatch({
        type: "feedback/saveError",
        message:
          err instanceof Error ? err.message : "Could not reset settings.",
      });
    } finally {
      dispatch({ type: "feedback/saving", saving: false });
    }
  }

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
    models: picker.models,
    modelsLoading: picker.loading,
    modelsError: picker.error,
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
