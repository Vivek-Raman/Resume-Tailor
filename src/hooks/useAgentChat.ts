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
import {
  getOpenRouterApiKey,
  getOpenRouterSelectedModel,
} from "@/lib/config/store";
import { createAgent, type CreateAgentOptions } from "../lib/ai/agent";

const PROMPT_PATH = "content/prompt.md";

type TailorAgent = ReturnType<typeof createAgent>;
export type TailorUIMessage = InferAgentUIMessage<TailorAgent>;

export type UseAgentChatOptions = Omit<
  CreateAgentOptions,
  "apiKey" | "modelId" | "resumeIdRef" | "instructions"
> &
  Omit<ChatInit<TailorUIMessage>, "transport"> & {
    experimental_throttle?: number;
    resume?: boolean;
    /** When set, scopes the chat instance id for persistence. */
    resumeId?: number | null;
    /** Initial messages to hydrate (e.g. from DB). */
    initialMessages?: TailorUIMessage[];
    /** When this changes (e.g. new tailor session), agent resume scope resets. */
    tailorFreshSessionKey?: number;
  };

export function useAgentChat(chatOptions?: UseAgentChatOptions) {
  const { data: creds } = useQuery({
    queryKey: queryKeys.openrouter.chatCredentials(),
    queryFn: async () => {
      const [apiKey, modelId] = await Promise.all([
        getOpenRouterApiKey(),
        getOpenRouterSelectedModel(),
      ]);
      return { apiKey, modelId };
    },
  });

  const { data: instructionsFromFile } = useQuery({
    queryKey: queryKeys.instructions(PROMPT_PATH),
    queryFn: async () => {
      await initDirectoriesInDocs();
      await ensureTextFileInDocs(PROMPT_PATH, DEFAULT_AGENT_INSTRUCTIONS);
      return readTextFileInDocs(PROMPT_PATH);
    },
  });

  const apiKey = creds?.apiKey?.trim();
  const modelId = creds?.modelId?.trim();
  const instructions =
    instructionsFromFile?.trim() || DEFAULT_AGENT_INSTRUCTIONS;

  const {
    resumeId = null,
    initialMessages = [],
    resume,
    experimental_throttle,
    onError: onUserError,
    messages: messagesFromOptions,
    tailorFreshSessionKey,
    ...restChatOptions
  } = chatOptions ?? {};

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
          apiKey: apiKey || "",
          modelId: modelId || "",
          resumeIdRef,
          instructions,
        }),
      }),
    [apiKey, modelId, instructions],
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

  return { ...chat, resumeIdRef };
}
