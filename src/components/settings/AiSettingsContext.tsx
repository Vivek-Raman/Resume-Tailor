import {
  createContext,
  useContext,
  type ReactNode,
} from "react";

import { useAiSettingsState } from "@/components/settings/useAiSettings";

type AiSettingsContextValue = ReturnType<
  typeof useAiSettingsState
>;

const AiSettingsContext =
  createContext<AiSettingsContextValue | null>(null);

export function AiSettingsProvider({
  children,
}: {
  children: ReactNode;
}) {
  const value = useAiSettingsState();
  return (
    <AiSettingsContext.Provider value={value}>
      {children}
    </AiSettingsContext.Provider>
  );
}

export function useAiSettings(): AiSettingsContextValue {
  const ctx = useContext(AiSettingsContext);
  if (!ctx) {
    throw new Error(
      "useAiSettings must be used within AiSettingsProvider",
    );
  }
  return ctx;
}
