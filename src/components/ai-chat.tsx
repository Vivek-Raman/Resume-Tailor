"use client";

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
import { useAgentChat } from "@/lib/ai/useAgentChat";
import { MessageSquare } from "lucide-react";
import { useCallback, useState } from "react";

export function TailorChatPanel() {
  const { messages, sendMessage, status, stop, error, clearError } =
    useAgentChat();

  const [input, setInput] = useState("");

  const handleSubmit = useCallback(
    (message: PromptInputMessage) => {
      if (!message.text.trim()) return;
      clearError();
      void sendMessage({ text: message.text }).then(() => {
        setInput("");
      });
    },
    [sendMessage, clearError],
  );

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 p-3">
      <Conversation className="min-h-0 flex-1">
        <ConversationContent>
          {messages.length === 0 ? (
            <ConversationEmptyState
              description="Ask for bullet rewrites, keyword alignment, or a full pass on your resume."
              icon={<MessageSquare className="size-12" />}
              title="Start tailoring"
            />
          ) : (
            messages.map((message) => (
              <Message from={message.role} key={message.id}>
                <MessageContent>
                  {message.parts.map((part, i) => {
                    switch (part.type) {
                      case "text":
                        return (
                          <MessageResponse key={`${message.id}-${i}`}>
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
        {/* <ConversationDownload messages={messages} filename="tailor-chat.md" /> */}
        <ConversationScrollButton />
      </Conversation>

      {error && (
        <div className="border-t bg-destructive/10 px-3 py-2 text-destructive text-xs">
          {error.message}
        </div>
      )}

      <div>
        <PromptInput
          className="border-0 shadow-none"
          onSubmit={(msg) => handleSubmit(msg)}
        >
          <PromptInputTextarea
            placeholder="Paste the job description or request edits..."
            value={input}
            rows={10}
            onChange={(e) => setInput(e.currentTarget.value)}
            autoFocus
          />
          <PromptInputSubmit
            disabled={
              (status === "ready" || status === "error") && !input.trim()
            }
            onStop={() => void stop()}
            status={status}
          />
        </PromptInput>
      </div>
    </div>
  );
}
