import { appLifecycle } from "@/lib/app-lifecycle";
import { useChat } from "@ai-sdk/react";
import { useQuery } from "@tanstack/react-query";
import {
  DirectChatTransport,
  type ChatInit,
  type InferAgentUIMessage,
} from "ai";
import { useEffect, useMemo, useRef } from "react";
import { DEFAULT_AGENT_INSTRUCTIONS } from "@/lib/ai/default-instructions";
import {
  ensureTextFileInDocs,
  initDirectoriesInDocs,
  readTextFileInDocs,
} from "@/lib/os/fs";
import { queryKeys } from "@/lib/query-keys";
import { notifyErrorFromUnknown } from "@/lib/notify-error";
import type { AiSettings, ReasoningEffort } from "@/lib/ai/settings";
import { createAgent } from "../lib/ai/agent";

const PROMPT_PATH = "content/prompt.md";

type TailorAgent = ReturnType<typeof createAgent>;
export type TailorUIMessage = InferAgentUIMessage<TailorAgent>;

export type UseAgentChatOptions = Omit<ChatInit<TailorUIMessage>, "transport"> & {
  settings: AiSettings;
  effort: ReasoningEffort;
  experimental_throttle?: number;
  resume?: boolean;
  /** When set, scopes the chat instance id for persistence. */
  resumeId?: number | null;
  /** Initial messages to hydrate (e.g. from DB). */
  initialMessages?: TailorUIMessage[];
  /** When this changes (e.g. new tailor session), agent resume scope resets. */
  tailorFreshSessionKey?: number;
};

export function useAgentChat(chatOptions: UseAgentChatOptions) {
  const { data: instructionsFromFile } = useQuery({
    queryKey: queryKeys.instructions(PROMPT_PATH),
    queryFn: async () => {
      await initDirectoriesInDocs();
      await ensureTextFileInDocs(PROMPT_PATH, DEFAULT_AGENT_INSTRUCTIONS);
      return readTextFileInDocs(PROMPT_PATH);
    },
  });

  const instructions =
    instructionsFromFile?.trim() || DEFAULT_AGENT_INSTRUCTIONS;

  const {
    settings: { apiKey, baseURL, modelId },
    effort,
    resumeId = null,
    initialMessages = [],
    resume,
    experimental_throttle,
    onError: onUserError,
    messages: messagesFromOptions,
    tailorFreshSessionKey,
    ...restChatOptions
  } = chatOptions;

  const resumeIdRef = useRef(0);

  useEffect(() => {
    resumeIdRef.current = 0;
  }, [tailorFreshSessionKey]);

  useEffect(() => {
    if (resumeId != null) {
      resumeIdRef.current = resumeId;
    }
  }, [resumeId]);

  const transport = useMemo(
    () =>
      new DirectChatTransport({
        agent: createAgent({
          apiKey,
          baseURL,
          modelId,
          effort,
          resumeIdRef,
          instructions,
        }),
      }),
    [apiKey, baseURL, modelId, effort, instructions],
  );

  const chatId = resumeId != null ? `tailor-${resumeId}` : "tailor-new";

  const chat = useChat<TailorUIMessage>({
    ...restChatOptions,
    id: chatId,
    messages: messagesFromOptions ?? initialMessages,
    resume,
    experimental_throttle,
    transport,
    onError: (err) => {
      notifyErrorFromUnknown(err, { duration: Infinity });
      onUserError?.(err);
    },
  });

  return {
    ...chat,
    resumeIdRef,
    sendMessage: (...args: Parameters<typeof chat.sendMessage>) => appLifecycle.work("AI request", () => chat.sendMessage(...args)),
    regenerate: (...args: Parameters<typeof chat.regenerate>) => appLifecycle.work("AI request", () => chat.regenerate(...args)),
  };
}
