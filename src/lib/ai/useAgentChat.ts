import { useChat } from "@ai-sdk/react";
import { useQuery } from "@tanstack/react-query";
import {
  DirectChatTransport,
  type ChatInit,
  type InferAgentUIMessage,
} from "ai";
import { useMemo } from "react";
import { createAgent, type CreateAgentOptions } from "./agent";
import { notifyErrorFromUnknown } from "@/lib/notify-error";
import {
  getOpenRouterApiKey,
  getOpenRouterSelectedModel,
} from "@/lib/vault/keyring";
import { queryKeys } from "@/lib/query-keys";

type TailorAgent = ReturnType<typeof createAgent>;
export type TailorUIMessage = InferAgentUIMessage<TailorAgent>;

export type UseAgentChatOptions = Omit<
  CreateAgentOptions,
  "apiKey" | "modelId" | "resumeId"
> &
  Omit<ChatInit<TailorUIMessage>, "transport"> & {
    experimental_throttle?: number;
    resume?: boolean;
    /** When set, scopes the chat instance id for persistence. */
    resumeId?: number | null;
    /** Initial messages to hydrate (e.g. from DB). */
    initialMessages?: TailorUIMessage[];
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

  const apiKey = creds?.apiKey?.trim();
  const modelId = creds?.modelId?.trim();

  const {
    resumeId = null,
    initialMessages = [],
    resume,
    experimental_throttle,
    onError: onUserError,
    messages: messagesFromOptions,
    ...restChatOptions
  } = chatOptions ?? {};

  const transport = useMemo(
    () =>
      new DirectChatTransport({
        agent: createAgent({
          apiKey: apiKey || "",
          modelId: modelId || "",
          resumeId: resumeId ?? 0,
        }),
      }),
    [apiKey, modelId, resumeId],
  );

  const chatId = resumeId != null ? `tailor-${resumeId}` : "tailor-new";

  return useChat<TailorUIMessage>({
    ...restChatOptions,
    id: chatId,
    messages: messagesFromOptions ?? initialMessages,
    resume,
    experimental_throttle,
    transport,
    onError: (err) => {
      notifyErrorFromUnknown(err);
      onUserError?.(err);
    },
  });
}
