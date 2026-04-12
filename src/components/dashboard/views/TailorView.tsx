"use client";

import { lazy, Suspense } from "react";

import { TailorChatPanel } from "@/components/tailor/ai-chat";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDashboard } from "@/context/DashboardContext";

const ResumePdfPanel = lazy(() =>
  import("@/components/tailor/ResumePdfPanel").then((m) => ({
    default: m.ResumePdfPanel,
  })),
);
const SourceEditor = lazy(() =>
  import("@/components/tailor/source-editor").then((m) => ({
    default: m.SourceEditor,
  })),
);

function TailorPanelFallback() {
  return (
    <div className="text-muted-foreground flex min-h-0 flex-1 items-center justify-center text-sm">
      Loading…
    </div>
  );
}

export function TailorView() {
  const { selectedResume, tailorFreshSessionKey } = useDashboard();

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <ResizablePanelGroup
        direction="horizontal"
        className="flex min-h-0 min-w-0 flex-1 overflow-hidden"
      >
        <ResizablePanel
          className="min-h-0 min-w-0"
          defaultSize={58}
          minSize={30}
        >
          <Suspense fallback={<TailorPanelFallback />}>
            <ResumePdfPanel />
          </Suspense>
        </ResizablePanel>

        <ResizableHandle />

        <ResizablePanel
          className="flex min-h-0 min-w-0 flex-col border-l border-border/60 bg-muted/20"
          defaultSize={42}
          minSize={28}
        >
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <Tabs
              defaultValue="chat"
              className="flex min-h-0 flex-1 flex-col gap-0"
            >
              <TabsList variant="line" className="mb-1">
                <TabsTrigger
                  value="source"
                  className="max-w-none flex-none rounded-none px-3 text-sm"
                >
                  Source
                </TabsTrigger>
                <TabsTrigger
                  value="chat"
                  className="max-w-none flex-none rounded-none px-3 text-sm"
                >
                  Chat
                </TabsTrigger>
              </TabsList>
              <TabsContent
                value="source"
                className="mt-0 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden p-0"
              >
                <Suspense fallback={<TailorPanelFallback />}>
                  <SourceEditor />
                </Suspense>
              </TabsContent>
              <TabsContent
                value="chat"
                className="mt-0 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden p-0"
              >
                <TailorChatPanel
                  key={selectedResume?.id ?? `new-${tailorFreshSessionKey}`}
                />
              </TabsContent>
            </Tabs>
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}
