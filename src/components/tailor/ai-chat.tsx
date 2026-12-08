import { appLifecycle } from "@/lib/app-lifecycle";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller";
import { InputGroup, InputGroupButton, InputGroupTextarea } from "@/components/ui/input-group";
import { TailorMessage } from "./tailor-message";
import { Button } from "@/components/ui/button";
import { useDashboard } from "@/context/DashboardContext";
import { useAgentChat, type TailorUIMessage } from "@/hooks/useAgentChat";
import { extractCompanyName } from "@/lib/ai/ai-prompt";
import { useCreateResume } from "@/hooks/useCreateResume";
import { MessageRepository } from "@/lib/db/message";
import { getAiSettings } from "@/lib/config/store";
import { isAiConfigured } from "@/lib/ai/settings";
import { notifyErrorFromUnknown } from "@/lib/notify-error";
import { queryKeys } from "@/lib/query-keys";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpIcon, LoaderCircleIcon, MessageSquare, SquareIcon } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { Link } from "react-router-dom";

export function TailorChatPanel() {
  const { selectedResume } = useDashboard();
  const resumeId = selectedResume?.id;
  const shouldLoadMessages = resumeId != null;

  const { data: creds, isPending: credsPending, isError: credsError, refetch: retryCredentials } = useQuery({
    queryKey: queryKeys.ai.chatCredentials(),
    queryFn: getAiSettings,
  });

  const apiKeyConfigured = Boolean(creds && isAiConfigured(creds));

  const { data: dbMessages, isSuccess, isError: messagesError, refetch: retryMessages } = useQuery({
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

  if (credsError || messagesError) {
    return <div role="alert" className="m-auto space-y-3 p-6 text-center text-sm">
      <p>{credsError ? "Could not load your AI connection." : "Could not load this conversation."}</p>
      <Button variant="outline" onClick={() => void (credsError ? retryCredentials() : retryMessages())}>Try again</Button>
    </div>;
  }

  if (!apiKeyConfigured) {
    return (
      <div className="flex h-full min-h-0 flex-col justify-center gap-3 px-5 py-4 md:px-6">
        <p className="text-muted-foreground text-sm">
          Configure your AI endpoint and model in Settings before tailoring.
        </p>
        <Button variant="secondary" className="w-fit" nativeButton={false} render={<Link to="/settings" />}>
          Open settings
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
  const { messages, sendMessage, status, stop, error, regenerate, clearError, resumeIdRef } =
    useAgentChat({
      resumeId: resumeId ?? null,
      initialMessages,
      tailorFreshSessionKey,
      onFinish: ({ messages }) => persistMessages(messages),
    });

  const createResume = useCreateResume();
  const queryClient = useQueryClient();

  const [input, setInput] = useState("");
  const [pendingFirstMessage, setPendingFirstMessage] = useState(false);

  const pendingResumeCreationRef = useRef(false);
  const pendingResumeIdRef = useRef<number | null>(null);
  const pendingResumeMetaRef = useRef<{
    created_at: string;
    job_summary: string;
    company_name: string;
  } | null>(null);
  function persistMessages(finishedMessages: TailorUIMessage[]) {
    const id = selectedResume?.id ?? pendingResumeIdRef.current;
    if (id == null) return;
    const pendingMeta = pendingResumeMetaRef.current;
    const pendingId = pendingResumeIdRef.current;
    const key = `messages:${id}`;
    appLifecycle.stage(key, JSON.stringify(finishedMessages), async value => {
      await MessageRepository.saveForResume(id, JSON.parse(value));
    });
    void appLifecycle.flush(key).then(() => {
      queryClient.setQueryData(queryKeys.messages.byResume(id), finishedMessages);
      if (pendingMeta != null && pendingId != null) {
        setSelectedResume({ id: pendingId, ...pendingMeta });
        pendingResumeIdRef.current = null;
        pendingResumeMetaRef.current = null;
        void queryClient.invalidateQueries({ queryKey: ["resumes"] });
      }
      requestPdfRebuild();
    }).catch(error => notifyErrorFromUnknown(error, { duration: Infinity }));
  }

  const handleSubmit = useCallback(
    async (draft: string) => {
      if (!draft.trim() || pendingResumeCreationRef.current || pendingFirstMessage || status === "streaming" || status === "submitted") return;
      let finish: () => void;
      try { finish = appLifecycle.begin("Preparing AI request"); }
      catch (error) { notifyErrorFromUnknown(error); return; }
      try {
        clearError();
        const text = draft.trim();
        setInput("");
        if (messages.length === 0 && resumeId == null && pendingResumeIdRef.current == null) {
          pendingResumeCreationRef.current = true;
          setPendingFirstMessage(true);
          try {
            const companyName = await extractCompanyName(text);
            const created_at = new Date().toISOString();
            const newId = await createResume({
              created_at,
              job_summary: text,
              company_name: companyName,
            });
            resumeIdRef.current = newId;
            pendingResumeIdRef.current = newId;
            pendingResumeMetaRef.current = {
              created_at,
              job_summary: text,
              company_name: companyName,
            };
            void queryClient.invalidateQueries({ queryKey: ["resumes"] });
          } catch (err) {
            setInput(text);
            notifyErrorFromUnknown(err, { duration: Infinity });
            return;
          } finally {
            pendingResumeCreationRef.current = false;
            setPendingFirstMessage(false);
          }
        }
        try {
          await sendMessage({ text });
        } catch (error) {
          setInput(text);
          notifyErrorFromUnknown(error);
        }
      } finally { finish(); }
    },
    [
      sendMessage,
      pendingFirstMessage,
      status,
      clearError,
      createResume,
      messages.length,
      queryClient,
      resumeId,
      resumeIdRef,
    ],
  );

  const effectiveStatus = pendingFirstMessage ? "submitted" : status;

  const isGenerating = effectiveStatus === "submitted" || effectiveStatus === "streaming";

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col gap-4 py-5 pe-2">
      <MessageScrollerProvider autoScroll defaultScrollPosition="end">
        <MessageScroller>
          <MessageScrollerViewport>
            <MessageScrollerContent
              className="gap-7 px-5 pt-1 pb-2 md:gap-8 md:px-6"
              aria-busy={effectiveStatus === "streaming"}
            >
              {messages.length === 0 ? (
                <div className="m-auto flex max-w-sm flex-col items-center gap-3 p-4 text-center">
                  <MessageSquare className="size-8 text-muted-foreground" aria-hidden />
                  <div className="space-y-1">
                    <h2 className="text-lg font-semibold">Start with the job description</h2>
                    <p className="text-sm text-muted-foreground">
                      Paste the role and requirements below. The assistant uses your persona to tailor the resume, then you can ask for changes.
                    </p>
                  </div>
                </div>
              ) : (
                messages.map((message, index) => (
                  <MessageScrollerItem key={message.id} messageId={message.id}>
                    <TailorMessage
                      message={message}
                      streaming={effectiveStatus === "streaming" && index === messages.length - 1}
                    />
                  </MessageScrollerItem>
                ))
              )}
            </MessageScrollerContent>
          </MessageScrollerViewport>
          <MessageScrollerButton aria-label="Jump to latest message" />
        </MessageScroller>
      </MessageScrollerProvider>

      <div className="flex shrink-0 flex-col gap-3 px-5 md:px-6">
        {error && <div role="alert" className="bg-destructive/5 space-y-2 rounded-md border border-destructive/25 p-3 text-sm">
          <p>The assistant could not finish its response. Check your connection and AI settings, then try again.</p>
          <Button size="sm" variant="outline" onClick={() => { clearError(); void regenerate().catch(notifyErrorFromUnknown); }}>Retry response</Button>
        </div>}
        {effectiveStatus === "submitted" && <p role="status" className="text-muted-foreground text-xs">{pendingFirstMessage ? "Creating your resume…" : "Waiting for the assistant…"}</p>}
        <form onSubmit={(event) => {
          event.preventDefault();
          void handleSubmit(input);
        }}>
          <InputGroup className="gap-1 rounded-xl bg-background p-2 shadow-none">
            <InputGroupTextarea
              aria-label="Message to the tailoring assistant"
              placeholder={messages.length === 0 ? "Paste a job description…" : "Ask for changes to your resume…"}
              value={input}
              rows={1}
              className="max-h-[35dvh] min-h-8 min-w-0 px-2 py-1.5"
              onChange={(e) => setInput(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.shiftKey) return;
                // WebKit can clear isComposing before the IME confirmation keydown.
                if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
                e.preventDefault();
                if (!e.repeat) e.currentTarget.form?.requestSubmit();
              }}
            />
            <InputGroupButton
              className="shrink-0 self-end rounded-full"
              size="icon-sm"
              variant="default"
              type={isGenerating ? "button" : "submit"}
              disabled={pendingFirstMessage || (!isGenerating && !input.trim())}
              aria-label={pendingFirstMessage ? "Creating resume" : isGenerating ? "Stop response" : "Send message"}
              onClick={isGenerating ? () => void stop() : undefined}
            >
              {effectiveStatus === "submitted" ? (
                <LoaderCircleIcon className="motion-safe:animate-spin" aria-hidden />
              ) : isGenerating ? (
                <SquareIcon aria-hidden />
              ) : (
                <ArrowUpIcon aria-hidden />
              )}
            </InputGroupButton>
          </InputGroup>
        </form>
      </div>
    </div>
  );
}
