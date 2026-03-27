import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { openRouterApiKeyConfigured } from "@/lib/keyring";

export type UserContextValue = {
  apiKeyConfigured: boolean | null;
  refreshApiKeyConfigured: () => Promise<void>;
};

const UserContext = createContext<UserContextValue | undefined>(undefined);

export function UserProvider({ children }: { children: ReactNode }) {
  const [apiKeyConfigured, setApiKeyConfigured] = useState<boolean | null>(
    null,
  );

  const refreshApiKeyConfigured = useCallback(async () => {
    const configured = await openRouterApiKeyConfigured();
    setApiKeyConfigured(configured);
  }, []);

  useEffect(() => {
    void refreshApiKeyConfigured();
  }, [refreshApiKeyConfigured]);

  const value: UserContextValue = {
    apiKeyConfigured,
    refreshApiKeyConfigured,
  };

  return (
    <UserContext.Provider value={value}>{children}</UserContext.Provider>
  );
}

export function useUser(): UserContextValue {
  const ctx = useContext(UserContext);
  if (ctx === undefined) {
    throw new Error("useUser must be used within UserProvider");
  }
  return ctx;
}
