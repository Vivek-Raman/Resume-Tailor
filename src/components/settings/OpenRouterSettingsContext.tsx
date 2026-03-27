import {
  createContext,
  useContext,
  type ReactNode,
} from "react";

import { useOpenRouterSettingsState } from "@/components/settings/useOpenRouterSettings";

type OpenRouterSettingsContextValue = ReturnType<
  typeof useOpenRouterSettingsState
>;

const OpenRouterSettingsContext =
  createContext<OpenRouterSettingsContextValue | null>(null);

export function OpenRouterSettingsProvider({
  children,
}: {
  children: ReactNode;
}) {
  const value = useOpenRouterSettingsState();
  return (
    <OpenRouterSettingsContext.Provider value={value}>
      {children}
    </OpenRouterSettingsContext.Provider>
  );
}

export function useOpenRouterSettings(): OpenRouterSettingsContextValue {
  const ctx = useContext(OpenRouterSettingsContext);
  if (!ctx) {
    throw new Error(
      "useOpenRouterSettings must be used within OpenRouterSettingsProvider",
    );
  }
  return ctx;
}
