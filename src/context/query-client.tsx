import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

const defaultOptions = {
  queries: {
    staleTime: 60_000,
    gcTime: 30 * 60_000,
  },
} as const;

function makeClient() {
  return new QueryClient({ defaultOptions });
}

/** Stable QueryClient across Strict Mode remounts. */
export function AppQueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(makeClient);
  return (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}
