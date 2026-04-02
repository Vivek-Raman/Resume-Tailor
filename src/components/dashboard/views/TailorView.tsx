"use client";

import { TailorChatPanel } from "@/components/tailor/ai-chat";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { useDashboard } from "@/context/DashboardContext";
import { ResumePdfPanel } from "@/components/tailor/ResumePdfPanel";

export function TailorView() {
  const { selectedResume, tailorFreshSessionKey } = useDashboard();

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <ResizablePanelGroup
        direction="horizontal"
        className="flex min-h-0 min-w-0 flex-1 overflow-hidden"
      >
        <ResizablePanel className="min-h-0 min-w-0" defaultSize={58} minSize={30}>
          <ResumePdfPanel />
        </ResizablePanel>

        <ResizableHandle />

        <ResizablePanel
          className="min-h-0 min-w-0 border-l border-border/60 bg-muted/20"
          defaultSize={42}
          minSize={28}
        >
          <TailorChatPanel
            key={selectedResume?.id ?? `new-${tailorFreshSessionKey}`}
          />
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}
