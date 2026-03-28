import { useChat } from "@ai-sdk/react";
import { useQuery } from "@tanstack/react-query";
import {
  DirectChatTransport,
  type ChatInit,
  type InferAgentUIMessage,
} from "ai";
import { useMemo } from "react";
import { createAgent, type CreateAgentOptions } from "./agent";
import { getOpenRouterApiKey, getOpenRouterSelectedModel } from "../keyring";
import { queryKeys } from "../query-keys";

type TailorAgent = ReturnType<typeof createAgent>;
export type TailorUIMessage = InferAgentUIMessage<TailorAgent>;

export type UseAgentChatOptions = CreateAgentOptions &
  Omit<ChatInit<TailorUIMessage>, "transport"> & {
    experimental_throttle?: number;
    resume?: boolean;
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

  const apiKey = creds?.apiKey ?? null;
  const modelId = creds?.modelId ?? null;

  const transport = useMemo(
    () =>
      new DirectChatTransport({
        agent: createAgent({
          apiKey: apiKey ?? "",
          modelId: modelId ?? "",
        }),
      }),
    [apiKey, modelId],
  );

  return useChat<TailorUIMessage>({
    ...chatOptions,
    transport,
  });
}
