import { isReasoningUIPart, isToolUIPart, type DynamicToolUIPart, type ToolUIPart } from "ai";
import { BrainIcon, ListTreeIcon, WrenchIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Streamdown } from "streamdown";
import { cjk } from "@streamdown/cjk";
import { code } from "@streamdown/code";
import { math } from "@streamdown/math";
import { mermaid } from "@streamdown/mermaid";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Message, MessageContent } from "@/components/ui/message";
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace";
import type { TailorUIMessage } from "@/hooks/useAgentChat";
import { MessageResponse } from "./message-response";

const reasoningPlugins = { cjk, code, math, mermaid };

type ToolPart = ToolUIPart | DynamicToolUIPart;
type Activity = {
  key: string;
  title: string;
  icon: typeof BrainIcon;
  status?: "running" | "error" | "pending";
  detail?: string;
  reasoning?: string;
};

const toolLabels: Record<string, string> = {
  readPersona: "Read persona",
  readResume: "Read resume",
  writeResume: "Update resume",
  compileResume: "Compile PDF",
};

function toolActivity(part: ToolPart, streaming: boolean): Activity {
  const name = part.type === "dynamic-tool" ? part.toolName : part.type.slice(5);
  const title = toolLabels[name] ?? name;
  const output = part.state === "output-available" ? part.output : undefined;
  const result = typeof output === "object" && output !== null ? output : {};
  const failed = part.state === "output-error" ||
    ("success" in result && result.success === false) ||
    ("error" in result && typeof result.error === "string");
  const pageCount = name === "compileResume" && "pageCount" in result && typeof result.pageCount === "number"
    ? result.pageCount
    : undefined;
  const exitCode = name === "compileResume" && "exitCode" in result && typeof result.exitCode === "number"
    ? result.exitCode
    : undefined;

  let label = "Interrupted";
  let status: Activity["status"];
  if (failed) {
    label = "Failed";
    status = "error";
  } else if (part.state === "output-available") {
    label = "Complete";
  } else if (part.state === "output-denied") {
    label = "Denied";
  } else if (part.state === "approval-requested") {
    label = "Awaiting approval";
    status = "pending";
  } else if (part.state === "approval-responded") {
    label = "Approval received";
    status = "pending";
  } else if (streaming) {
    label = part.state === "input-streaming" ? "Preparing" : "Running";
    status = part.state === "input-streaming" ? "pending" : "running";
  }

  const detail = pageCount !== undefined
    ? `${pageCount} ${pageCount === 1 ? "page" : "pages"}`
    : exitCode ? `Exit code ${exitCode}` : undefined;
  return { key: part.toolCallId, title: `${title} · ${label}`, icon: WrenchIcon, status, detail };
}

function ActivityLine({ item }: { item: Activity }) {
  const Icon = item.icon;
  return (
    <TraceLine status={item.status}>
      <TraceIcon><Icon /></TraceIcon>
      <TraceTitle>{item.title}</TraceTitle>
      {item.detail && <TraceDescription>{item.detail}</TraceDescription>}
    </TraceLine>
  );
}

function ActivityDisclosure({
  item,
  children,
  running,
}: {
  item: Activity;
  children: ReactNode;
  running: boolean;
}) {
  const [open, setOpen] = useState<boolean>();
  return (
    <TraceCollapsible open={open ?? running} onOpenChange={setOpen}>
      <TraceCollapsibleTrigger><ActivityLine item={item} /></TraceCollapsibleTrigger>
      <TraceCollapsibleContent>{children}</TraceCollapsibleContent>
    </TraceCollapsible>
  );
}

function ActivityRow({ item }: { item: Activity }) {
  if (item.reasoning === undefined) return <ActivityLine item={item} />;
  const running = item.status === "running";
  return (
    <ActivityDisclosure item={item} running={running}>
      <Streamdown isAnimating={running} plugins={reasoningPlugins}>{item.reasoning}</Streamdown>
    </ActivityDisclosure>
  );
}

function ActivityGroup({ items, running }: { items: Activity[]; running: boolean }) {
  if (items.length === 1) return <Trace><ActivityRow item={items[0]} /></Trace>;
  const failed = items.some((item) => item.status === "error");
  return (
    <Trace>
      <ActivityDisclosure
        running={running}
        item={{
          key: items[0].key,
          icon: ListTreeIcon,
          title: running ? "Working…" : failed ? `${items.length} steps · Tool failed` : `${items.length} steps`,
          status: running ? "running" : failed ? "error" : undefined,
        }}
      >
        <Trace>{items.map((item) => <ActivityRow key={item.key} item={item} />)}</Trace>
      </ActivityDisclosure>
    </Trace>
  );
}

function renderAssistantParts(message: TailorUIMessage, streaming: boolean) {
  const nodes: ReactNode[] = [];
  let activity: Activity[] = [];
  const flushActivity = (running: boolean) => {
    if (activity.length === 0) return;
    nodes.push(<ActivityGroup key={`activity-${activity[0].key}`} items={activity} running={running} />);
    activity = [];
  };

  for (let index = 0; index < message.parts.length; index++) {
    const part = message.parts[index];
    if (part.type === "text") {
      if (!part.text) continue;
      flushActivity(false);
      nodes.push(<MessageResponse key={`text-${index}`} markdown>{part.text}</MessageResponse>);
    } else if (isReasoningUIPart(part)) {
      if (!part.text) continue;
      const running = streaming && index === message.parts.length - 1 && part.state !== "done";
      const previous = activity[activity.length - 1];
      if (previous?.reasoning !== undefined && isReasoningUIPart(message.parts[index - 1])) {
        previous.reasoning += `\n\n${part.text}`;
        previous.title = running ? "Thinking…" : "Reasoning";
        previous.status = running ? "running" : undefined;
      } else {
        activity.push({
          key: `reasoning-${index}`,
          title: running ? "Thinking…" : "Reasoning",
          icon: BrainIcon,
          status: running ? "running" : undefined,
          reasoning: part.text,
        });
      }
    } else if (isToolUIPart(part)) {
      activity.push(toolActivity(part, streaming));
    }
  }
  flushActivity(streaming);
  return nodes;
}

export function TailorMessage({ message, streaming }: { message: TailorUIMessage; streaming: boolean }) {
  const user = message.role === "user";
  const content = message.role === "assistant"
    ? renderAssistantParts(message, streaming)
    : message.parts.map((part, index) => {
      if (part.type === "text") return <MessageResponse key={index}>{part.text}</MessageResponse>;
      if (part.type === "file" && part.mediaType.startsWith("image/")) {
        return <img key={index} src={part.url} alt={part.filename || "Attached image"} className="max-h-64 max-w-full rounded-md object-contain" loading="lazy" />;
      }
    });

  return (
    <Message align={user ? "end" : "start"}>
      <MessageContent className="gap-4">
        {user ? (
          <Bubble align="end" variant="muted" className="max-w-[95%]">
            <BubbleContent className="flex flex-col gap-2 px-4 py-3">{content}</BubbleContent>
          </Bubble>
        ) : content}
      </MessageContent>
    </Message>
  );
}
