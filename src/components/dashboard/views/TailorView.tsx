"use client";

import { TailorChatPanel } from "@/components/ai-chat";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { useDashboard } from "@/context/DashboardContext";

export function TailorView() {
  const { selectedResume, tailorFreshSessionKey } = useDashboard();

  return (
    <ResizablePanelGroup direction="horizontal" className="h-full">
      <ResizablePanel className="min-h-0" defaultSize={58} minSize={30}>
        <div className="text-muted-foreground flex h-full min-h-0 min-w-0 flex-col overflow-y-auto px-5 py-6 text-sm md:px-8">
          <p className="max-w-prose leading-relaxed">
            Start a conversation on the right with a job description or ask for
            bullet rewrites. Structured resume content will show in this panel
            as the feature grows.
          </p>
        </div>
      </ResizablePanel>

      <ResizableHandle />

      <ResizablePanel
        className="min-h-0 border-l border-border/60 bg-muted/20"
        defaultSize={42}
        minSize={28}
      >
        <TailorChatPanel
          key={
            selectedResume?.id ??
            `new-${tailorFreshSessionKey}`
          }
        />
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}
