import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  Message,
  MessageContent,
  MessageResponse,
} from "@/components/ai-elements/message";
import {
  PromptInput,
  type PromptInputMessage,
  PromptInputSubmit,
  PromptInputTextarea,
} from "@/components/ai-elements/prompt-input";
import { Button } from "@/components/ui/button";
import { useDashboard } from "@/context/DashboardContext";
import { useAgentChat, type TailorUIMessage } from "@/lib/ai/useAgentChat";
import { extractCompanyName } from "@/lib/ai/ai-prompt";
import { useCreateResume } from "@/hooks/useCreateResume";
import { MessageRepository } from "@/lib/db/message";
import { getOpenRouterApiKey, getOpenRouterSelectedModel } from "@/lib/vault/keyring";
import { queryKeys } from "@/lib/query-keys";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageSquare } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

export function TailorChatPanel() {
  const { selectedResume } = useDashboard();
  const resumeId = selectedResume?.id;
  const shouldLoadMessages = resumeId != null;

  const { data: creds, isPending: credsPending } = useQuery({
    queryKey: queryKeys.openrouter.chatCredentials(),
    queryFn: async () => {
      const [apiKey, modelId] = await Promise.all([
        getOpenRouterApiKey(),
        getOpenRouterSelectedModel(),
      ]);
      return { apiKey, modelId };
    },
  });

  const apiKeyConfigured = Boolean(
    creds?.apiKey?.trim() && creds?.modelId?.trim(),
  );

  const { data: dbMessages, isSuccess } = useQuery({
    queryKey: queryKeys.messages.byResume(resumeId ?? 0),
    queryFn: () => MessageRepository.getByResumeId(resumeId!),
    enabled: shouldLoadMessages && !credsPending && apiKeyConfigured,
  });

  if (credsPending) {
    return (
      <div className="text-muted-foreground flex h-full min-h-0 flex-col items-center justify-center px-5 py-4 text-sm md:px-6">
        Loading…
      </div>
    );
  }

  if (!apiKeyConfigured) {
    return (
      <div className="flex h-full min-h-0 flex-col justify-center gap-3 px-5 py-4 md:px-6">
        <p className="text-muted-foreground text-sm">
          Configure your OpenRouter API key and model in Settings before
          tailoring.
        </p>
        <Button variant="secondary" className="w-fit" asChild>
          <Link to="/settings">Open settings</Link>
        </Button>
      </div>
    );
  }

  if (shouldLoadMessages && !isSuccess) {
    return (
      <div className="text-muted-foreground flex h-full min-h-0 flex-col items-center justify-center px-5 py-4 text-sm md:px-6">
        Loading conversation…
      </div>
    );
  }

  return (
    <TailorChatInner
      key={resumeId ?? "new"}
      resumeId={resumeId}
      initialMessages={
        ((shouldLoadMessages ? dbMessages : []) ?? []) as TailorUIMessage[]
      }
    />
  );
}

type TailorChatInnerProps = {
  resumeId: number | undefined;
  initialMessages: TailorUIMessage[];
};

function TailorChatInner({ resumeId, initialMessages }: TailorChatInnerProps) {
  const {
    tailorFreshSessionKey,
    selectedResume,
    setSelectedResume,
    requestPdfRebuild,
  } = useDashboard();
  const { messages, sendMessage, status, stop, clearError, resumeIdRef } =
    useAgentChat({
      resumeId: resumeId ?? null,
      initialMessages,
      tailorFreshSessionKey,
    });

  const createResume = useCreateResume();
  const queryClient = useQueryClient();

  const [input, setInput] = useState("");
  const [pendingFirstMessage, setPendingFirstMessage] = useState(false);

  const pendingResumeIdRef = useRef<number | null>(null);
  const pendingResumeMetaRef = useRef<{
    created_at: string;
    job_summary: string;
    company_name: string;
  } | null>(null);
  const prevStatusRef = useRef<string | null>(null);

  useEffect(() => {
    const prev = prevStatusRef.current;
    prevStatusRef.current = status;
    if (prev !== "streaming" || (status !== "ready" && status !== "error")) {
      return;
    }

    const id = selectedResume?.id ?? pendingResumeIdRef.current;
    if (id == null) return;

    const pendingMeta = pendingResumeMetaRef.current;
    const pendingId = pendingResumeIdRef.current;

    void (async () => {
      await MessageRepository.saveForResume(id, messages);
      queryClient.setQueryData(queryKeys.messages.byResume(id), messages);
      if (pendingMeta != null && pendingId != null) {
        setSelectedResume({
          id: pendingId,
          ...pendingMeta,
        });
        pendingResumeIdRef.current = null;
        pendingResumeMetaRef.current = null;
        void queryClient.invalidateQueries({ queryKey: ["resumes"] });
      }
      void queryClient.invalidateQueries({
        queryKey: queryKeys.messages.byResume(id),
      });
      requestPdfRebuild();
    })();
  }, [
    status,
    messages,
    selectedResume?.id,
    queryClient,
    setSelectedResume,
    requestPdfRebuild,
  ]);

  const handleSubmit = useCallback(
    async (message: PromptInputMessage) => {
      if (!message.text.trim()) return;
      clearError();
      setInput("");
      if (messages.length === 0 && resumeId == null) {
        setPendingFirstMessage(true);
        try {
          const companyName = await extractCompanyName(message.text);
          const created_at = new Date().toISOString();
          const newId = await createResume({
            created_at,
            job_summary: message.text,
            company_name: companyName,
          });
          resumeIdRef.current = newId;
          pendingResumeIdRef.current = newId;
          pendingResumeMetaRef.current = {
            created_at,
            job_summary: message.text,
            company_name: companyName,
          };
          void queryClient.invalidateQueries({ queryKey: ["resumes"] });
        } finally {
          setPendingFirstMessage(false);
        }
      }
      return sendMessage({ text: message.text });
    },
    [
      sendMessage,
      clearError,
      createResume,
      messages.length,
      queryClient,
      resumeId,
      resumeIdRef,
    ],
  );

  const effectiveStatus = pendingFirstMessage ? "submitted" : status;

  const submitDisabled =
    (status === "ready" || status === "error") && !input.trim();

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 px-5 py-4 md:px-6">
      <Conversation className="min-h-0 flex-1">
        <ConversationContent className="px-0">
          {messages.length === 0 ? (
            <ConversationEmptyState>
              <div className="text-muted-foreground">
                <MessageSquare className="mx-auto size-12" aria-hidden />
              </div>
              <div className="space-y-1">
                <h3 className="editorial-title text-base font-semibold text-foreground">
                  Start tailoring
                </h3>
                <p className="text-muted-foreground text-sm">
                  Ask for bullet rewrites, keyword alignment, or a full pass on
                  your resume.
                </p>
              </div>
            </ConversationEmptyState>
          ) : (
            messages.map((message) => (
              <Message from={message.role} key={message.id}>
                <MessageContent>
                  {message.parts.map((part, i) => {
                    switch (part.type) {
                      case "text":
                        return (
                          <MessageResponse
                            key={`${message.id}-${i}`}
                            markdown={message.role === "assistant"}
                          >
                            {part.text}
                          </MessageResponse>
                        );
                      default:
                        return null;
                    }
                  })}
                </MessageContent>
              </Message>
            ))
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <div>
        <PromptInput
          className="border-0 shadow-none"
          onSubmit={(msg) => void handleSubmit(msg)}
        >
          <PromptInputTextarea
            autoFocus
            placeholder="Paste the job description or request edits. Use Cmd+Enter to submit."
            value={input}
            rows={10}
            onChange={(e) => setInput(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (
                e.key !== "Enter" ||
                !(e.metaKey || e.ctrlKey) ||
                !input.trim() ||
                (effectiveStatus !== "ready" && effectiveStatus !== "error")
              ) {
                return;
              }
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }}
          />
          <PromptInputSubmit
            disabled={
              submitDisabled &&
              effectiveStatus !== "submitted" &&
              effectiveStatus !== "streaming"
            }
            onStop={() => void stop()}
            status={effectiveStatus}
          />
        </PromptInput>
      </div>
    </div>
  );
}
