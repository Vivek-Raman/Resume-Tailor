/**
 * Central query keys for invalidation and prefetch.
 *
 * Usage: AI keys — `UserContext`, `useAgentChat`, settings boot
 * (`setQueryData`), model picker (`useQuery`), save/reset (`invalidateQueries`).
 * `resumeDbInit` + `resumes.latest` — `DashboardSidebar`. `messages.byResume` —
 * `TailorChatPanel`. `persona` — `PersonaView`. `instructions` — `InstructionsView` / `useAgentChat`.
 */
export const queryKeys = {
  aiRoot: ["ai"] as const,
  ai: {
    chatCredentials: () => ["ai", "chat-credentials"] as const,
    configured: () => ["ai", "configured"] as const,
    models: (baseURL: string, keyRevision: number) =>
      ["ai", "models", baseURL, keyRevision] as const,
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
