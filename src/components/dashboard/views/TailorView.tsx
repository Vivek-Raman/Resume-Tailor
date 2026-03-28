"use client";

import { TailorChatPanel } from "@/components/ai-chat";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";

export function TailorView() {
  return (
    <ResizablePanelGroup direction="horizontal">
      <ResizablePanel className="min-h-0" defaultSize={58} minSize={30}>
        <div>Your tailoring workspace</div>
      </ResizablePanel>

      <ResizableHandle />

      <ResizablePanel className="min-h-0" defaultSize={42} minSize={28}>
        <TailorChatPanel />
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}
