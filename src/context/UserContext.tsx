import { useQuery } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ReactNode,
} from "react";

import { openRouterApiKeyConfigured } from "@/lib/vault/keyring";
import { queryKeys } from "@/lib/query-keys";

export type UserContextValue = {
  apiKeyConfigured: boolean | null;
  refreshApiKeyConfigured: () => Promise<void>;
};

const UserContext = createContext<UserContextValue | undefined>(undefined);

export function UserProvider({ children }: { children: ReactNode }) {
  const { data, refetch, isPending } = useQuery({
    queryKey: queryKeys.openrouter.apiKeyConfigured(),
    queryFn: openRouterApiKeyConfigured,
  });

  const refreshApiKeyConfigured = useCallback(async () => {
    await refetch();
  }, [refetch]);

  const apiKeyConfigured = isPending ? null : (data ?? false);

  const value = useMemo<UserContextValue>(
    () => ({
      apiKeyConfigured,
      refreshApiKeyConfigured,
    }),
    [apiKeyConfigured, refreshApiKeyConfigured],
  );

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
