import { appLifecycle } from "@/lib/app-lifecycle";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from "@/components/ui/input-group";
import { TailorMessage } from "./tailor-message";
import { Button } from "@/components/ui/button";
import { useDashboard } from "@/context/DashboardContext";
import { useAgentChat, type TailorUIMessage } from "@/hooks/useAgentChat";
import { extractCompanyName } from "@/lib/ai/ai-prompt";
import { useCreateResume } from "@/hooks/useCreateResume";
import { MessageRepository } from "@/lib/db/message";
import { getAiSettings } from "@/lib/config/store";
import { isAiConfigured, type AiSettings, type ReasoningEffort } from "@/lib/ai/settings";
import { fetchModels, type AiModelEntry } from "@/lib/ai-models";
import { notifyErrorFromUnknown } from "@/lib/notify-error";
import { queryKeys } from "@/lib/query-keys";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { convertToModelMessages } from "ai";
import { ArrowUpIcon, LoaderCircleIcon, MessageSquare, PaperclipIcon, SquareIcon, XIcon } from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ComposerOptions } from "./composer-options";
import { imageTypes, maxImageBytes, maxImages, readComposerImage, type ComposerImage } from "./composer-images";

export function TailorChatPanel() {
  const {
    selectedResume, tailorModelOverride, setTailorModelOverride, tailorEffort, setTailorEffort,
  } = useDashboard();
  const resumeId = selectedResume?.id;
  const shouldLoadMessages = resumeId != null;

  const { data: creds, isPending: credsPending, isError: credsError, refetch: retryCredentials } = useQuery({
    queryKey: queryKeys.ai.chatCredentials(),
    queryFn: getAiSettings,
  });

  const apiKeyConfigured = Boolean(creds && isAiConfigured(creds));
  const modelList = useQuery({
    queryKey: queryKeys.ai.models(creds?.baseURL),
    queryFn: ({ signal }) => fetchModels(creds!, signal),
    enabled: apiKeyConfigured,
    staleTime: 5 * 60_000,
    retry: false,
  });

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

  if (!creds || !apiKeyConfigured) {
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

  const defaultModelId = creds.modelId.trim();
  const modelOverride = tailorModelOverride?.baseURL === creds.baseURL ? tailorModelOverride.model : undefined;
  const modelsById = new Map(modelList.data?.map((model) => [model.id, model]));
  const defaultModel = modelsById.get(defaultModelId) ?? { id: defaultModelId, name: defaultModelId, isFree: false };
  const model = modelOverride ? modelsById.get(modelOverride.id) ?? modelOverride : defaultModel;
  if (model.id !== defaultModelId) modelsById.set(model.id, model);
  modelsById.delete(defaultModelId);
  const models = [defaultModel, ...Array.from(modelsById.values()).sort((a, b) => a.name.localeCompare(b.name))];
  const modelListStatus = modelList.isPending ? "Loading provider models…"
    : modelList.isError ? "Could not load provider models. Your Settings model is available."
    : models.length === 1 ? "Using the model from Settings." : undefined;

  return (
    <TailorChatInner
      key={resumeId ?? "new"}
      resumeId={resumeId}
      settings={{ ...creds, modelId: model.id }}
      models={models}
      model={model}
      modelListStatus={modelListStatus}
      onModelChange={(selected) => setTailorModelOverride(selected.id === defaultModelId ? undefined : { baseURL: creds.baseURL, model: selected })}
      effort={model.supportsReasoning === false ? "default" : tailorEffort}
      onEffortChange={setTailorEffort}
      initialMessages={
        ((shouldLoadMessages ? dbMessages : []) ?? []) as TailorUIMessage[]
      }
    />
  );
}

type TailorChatInnerProps = {
  resumeId: number | undefined;
  initialMessages: TailorUIMessage[];
  settings: AiSettings;
  models: AiModelEntry[];
  model: AiModelEntry;
  modelListStatus?: string;
  onModelChange: (model: AiModelEntry) => void;
  effort: ReasoningEffort;
  onEffortChange: (effort: ReasoningEffort) => void;
};

function TailorChatInner({
  resumeId, initialMessages, settings, models, model, modelListStatus, onModelChange, effort, onEffortChange,
}: TailorChatInnerProps) {
  const {
    tailorFreshSessionKey,
    selectedResume,
    setSelectedResume,
    requestPdfRebuild,
  } = useDashboard();
  const { messages, sendMessage, status, stop, error, regenerate, clearError, resumeIdRef } =
    useAgentChat({
      settings,
      effort,
      resumeId: resumeId ?? null,
      initialMessages,
      tailorFreshSessionKey,
      onFinish: ({ messages }) => persistMessages(messages),
    });

  const createResume = useCreateResume();
  const queryClient = useQueryClient();

  const [input, setInput] = useState("");
  const [images, setImages] = useState<ComposerImage[]>([]);
  const [readingImages, setReadingImages] = useState(false);
  const [imageError, setImageError] = useState<string>();
  const [pendingFirstMessage, setPendingFirstMessage] = useState(false);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const readingImagesRef = useRef(false);
  const sendingRef = useRef(false);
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

  const effectiveStatus = pendingFirstMessage ? "submitted" : status;
  const isGenerating = effectiveStatus === "submitted" || effectiveStatus === "streaming";
  const hasImageHistory = messages.some((message) => message.role === "user" && message.parts.some(
    (part) => part.type === "file" && part.mediaType.startsWith("image/"),
  ));
  const modelRejectsImages = model.supportsImages === false;
  const imageHistoryBlocked = modelRejectsImages && hasImageHistory;
  const imageSendBlocked = modelRejectsImages && (images.length > 0 || hasImageHistory);

  async function addImages(files: File[]) {
    if (!files.length || readingImagesRef.current || sendingRef.current || isGenerating) return;
    if (modelRejectsImages) {
      setImageError("Choose a model that supports images to attach one.");
      return;
    }

    const supported = files.filter((file) => imageTypes.includes(file.type) && file.size > 0 && file.size <= maxImageBytes);
    const accepted = supported.slice(0, maxImages - images.length);
    setImageError(supported.length !== files.length ? "Choose a JPEG, PNG, WebP, or GIF up to 5 MB."
      : accepted.length !== supported.length ? `You can attach up to ${maxImages} images.` : undefined);
    if (accepted.length === 0) return;

    readingImagesRef.current = true;
    setReadingImages(true);
    try {
      const results = await Promise.allSettled(accepted.map(readComposerImage));
      setImages((previous) => [...previous, ...results.flatMap((result) => result.status === "fulfilled" ? [result.value] : [])]);
      if (results.some((result) => result.status === "rejected")) {
        setImageError("Some images could not be read. Try attaching them again.");
      }
    } finally {
      readingImagesRef.current = false;
      setReadingImages(false);
    }
  }

  async function handleSubmit() {
    const text = input.trim();
    if ((!text && images.length === 0) || imageSendBlocked || readingImagesRef.current || sendingRef.current || isGenerating) return;

    sendingRef.current = true;
    let clearedDraft = false;
    let finish: (() => void) | undefined;
    try {
      finish = appLifecycle.begin("Preparing AI request");
      clearError();
      const parts: TailorUIMessage["parts"] = images.map(({ part }) => part);
      if (text) parts.unshift({ type: "text", text });
      if (messages.length === 0 && resumeId == null && pendingResumeIdRef.current == null) {
        setPendingFirstMessage(true);
        const firstMessage = await convertToModelMessages([{ role: "user", parts }]);
        const companyName = await extractCompanyName(firstMessage, settings);
        const meta = {
          created_at: new Date().toISOString(),
          job_summary: text || "Job description attached as images",
          company_name: companyName,
        };
        const newId = await createResume(meta);
        resumeIdRef.current = newId;
        pendingResumeIdRef.current = newId;
        pendingResumeMetaRef.current = meta;
        void queryClient.invalidateQueries({ queryKey: ["resumes"] });
        setPendingFirstMessage(false);
      }

      setInput("");
      setImages([]);
      setImageError(undefined);
      clearedDraft = true;
      await sendMessage({ parts });
    } catch (error) {
      if (clearedDraft) {
        setInput((draft) => draft || input);
        setImages(images);
      }
      notifyErrorFromUnknown(error, { duration: Infinity });
    } finally {
      sendingRef.current = false;
      setPendingFirstMessage(false);
      finish?.();
    }
  }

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
                      Paste the job description or attach a screenshot. The assistant uses your persona to tailor the resume.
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
          <Button size="sm" variant="outline" disabled={isGenerating || imageHistoryBlocked} onClick={() => { clearError(); void regenerate().catch(notifyErrorFromUnknown); }}>Retry response</Button>
        </div>}
        {effectiveStatus === "submitted" && <p role="status" className="text-muted-foreground text-xs">{pendingFirstMessage ? "Creating your resume…" : "Waiting for the assistant…"}</p>}
        <form onSubmit={(event) => {
          event.preventDefault();
          void handleSubmit();
        }}>
          <input
            ref={imageInputRef}
            type="file"
            hidden
            multiple
            accept={imageTypes.join(",")}
            onChange={(event) => {
              const files = Array.from(event.currentTarget.files ?? []);
              event.currentTarget.value = "";
              void addImages(files);
            }}
          />
          <InputGroup className="@container/composer gap-1 rounded-xl bg-background p-2 shadow-none">
            {images.length > 0 && (
              <ul aria-label="Attached images" className="flex w-full flex-wrap gap-2 px-1 pt-1">
                {images.map(({ id, part }) => (
                  <li key={id} className="relative size-16 rounded-md bg-muted ring-1 ring-border">
                    <img src={part.url} alt={part.filename || "Pasted image"} title={part.filename} className="size-full rounded-md object-cover" />
                    <InputGroupButton
                      size="icon-xs"
                      variant="outline"
                      className="absolute end-0.5 top-0.5 size-5 rounded-full bg-background/90"
                      aria-label={`Remove ${part.filename || "pasted image"}`}
                      disabled={pendingFirstMessage}
                      onClick={() => {
                        setImages((previous) => previous.filter((image) => image.id !== id));
                        setImageError(undefined);
                      }}
                    >
                      <XIcon className="size-3" aria-hidden />
                    </InputGroupButton>
                  </li>
                ))}
              </ul>
            )}
            <InputGroupTextarea
              aria-label="Message to the tailoring assistant"
              placeholder={messages.length === 0 ? "Paste a job description…" : "Ask for changes to your resume…"}
              value={input}
              readOnly={pendingFirstMessage}
              rows={1}
              className="max-h-[35dvh] min-h-8 min-w-0 px-2 py-1.5"
              onChange={(e) => setInput(e.currentTarget.value)}
              onPaste={(event) => {
                const files = Array.from(event.clipboardData.files).filter((file) => file.type.startsWith("image/"));
                if (files.length > 0) void addImages(files);
              }}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.shiftKey) return;
                // WebKit can clear isComposing before the IME confirmation keydown.
                if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
                e.preventDefault();
                if (!e.repeat) e.currentTarget.form?.requestSubmit();
              }}
            />
            <InputGroupAddon
              align="block-end"
              className="gap-0.5 px-0 py-0 @max-[14rem]/composer:grid @max-[14rem]/composer:grid-cols-[2rem_minmax(0,1fr)_2rem]"
            >
              <InputGroupButton
                size="icon-sm"
                className="shrink-0"
                disabled={isGenerating || readingImages || images.length >= maxImages || modelRejectsImages}
                aria-label="Attach images"
                title={modelRejectsImages ? "Choose a model that supports images" : `Attach up to ${maxImages} images, 5 MB each`}
                onClick={() => imageInputRef.current?.click()}
              >
                {readingImages ? <LoaderCircleIcon className="motion-safe:animate-spin" aria-hidden /> : <PaperclipIcon aria-hidden />}
              </InputGroupButton>
              <ComposerOptions
                models={models}
                model={model}
                modelListStatus={modelListStatus}
                onModelChange={onModelChange}
                effort={effort}
                onEffortChange={onEffortChange}
                disabled={isGenerating}
              />
              <InputGroupButton
                className="ml-auto shrink-0 rounded-full"
                size="icon-sm"
                variant="default"
                type={isGenerating ? "button" : "submit"}
                disabled={pendingFirstMessage || (!isGenerating && (readingImages || imageSendBlocked || (!input.trim() && images.length === 0)))}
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
            </InputGroupAddon>
          </InputGroup>
          {(imageSendBlocked || imageError) && (
            <p role="status" className="mt-1.5 text-xs text-muted-foreground">
              {imageSendBlocked ? "Choose a model that supports images to send this conversation." : imageError}
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
