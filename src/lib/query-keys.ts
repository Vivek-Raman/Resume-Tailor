/**
 * Central query keys for invalidation and prefetch.
 *
 * Usage: openrouter keys — `UserContext`, `useAgentChat`, settings boot
 * (`setQueryData`), model picker (`useQuery`), save/reset (`invalidateQueries`).
 * `resumeDbInit` + `resumes.latest` — `DashboardSidebar`. `messages.byResume` —
 * `TailorChatPanel`. `persona` — `PersonaView`. `instructions` — `InstructionsView` / `useAgentChat`.
 */
export const queryKeys = {
  openrouterRoot: ["openrouter"] as const,
  openrouter: {
    chatCredentials: () => ["openrouter", "chat-credentials"] as const,
    apiKeyConfigured: () => ["openrouter", "api-key-configured"] as const,
    models: () => ["openrouter", "models"] as const,
  },
  resumeDbInit: () => ["fs", "resume-db-init"] as const,
  resumes: {
    latest: (search: string) => ["resumes", "latest", search] as const,
  },
  messages: {
    byResume: (resumeId: number) =>
      ["messages", "by-resume", resumeId] as const,
  },
  persona: (path: string) => ["persona", path] as const,
  instructions: (path: string) => ["instructions", path] as const,
} as const;
