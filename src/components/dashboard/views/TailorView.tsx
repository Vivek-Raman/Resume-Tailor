"use client";
import { lazy, Suspense, useEffect, useState } from "react";
import { TailorChatPanel } from "@/components/tailor/ai-chat";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDashboard } from "@/context/DashboardContext";

const ResumePdfPanel = lazy(() => import("@/components/tailor/ResumePdfPanel").then((m) => ({ default: m.ResumePdfPanel })));
const SourceEditor = lazy(() => import("@/components/tailor/source-editor").then((m) => ({ default: m.SourceEditor })));
function TailorPanelFallback() {
  return <div role="status" className="text-muted-foreground m-auto p-6 text-sm">Loading workspace…</div>;
}

export function TailorView() {
  const { selectedResume, tailorFreshSessionKey } = useDashboard();
  const [activeTab, setActiveTab] = useState("preview");
  const [sourceOpened, setSourceOpened] = useState(false);
  useEffect(() => {
    setActiveTab("preview");
  }, [tailorFreshSessionKey]);

  return (
    <ResizablePanelGroup direction="horizontal" className="min-h-0 min-w-0 flex-1 overflow-hidden">
      <ResizablePanel defaultSize="55%" minSize="30%" className="flex min-h-0 min-w-0 flex-col">
        <Tabs
          value={activeTab}
          onValueChange={(tab) => {
            setActiveTab(tab);
            if (tab === "source") setSourceOpened(true);
          }}
          className="min-h-0 flex-1 gap-0"
        >
          <div className="shrink-0 border-b px-2">
            <TabsList variant="line" className="h-11 max-w-full" aria-label="Resume view">
              <TabsTrigger value="preview" className="min-w-0 leading-tight whitespace-normal">PDF preview</TabsTrigger>
              <TabsTrigger value="source" className="min-w-0 leading-tight whitespace-normal">LaTeX source</TabsTrigger>
            </TabsList>
          </div>
          <TabsContent forceMount value="preview" className="flex min-h-0 flex-col overflow-hidden data-[state=inactive]:hidden">
            <Suspense fallback={<TailorPanelFallback />}>
              <ResumePdfPanel />
            </Suspense>
          </TabsContent>
          <TabsContent forceMount value="source" className="flex min-h-0 flex-col overflow-hidden data-[state=inactive]:hidden">
            {sourceOpened && (
              <Suspense fallback={<TailorPanelFallback />}>
                <SourceEditor key={selectedResume?.id ?? "new"} />
              </Suspense>
            )}
          </TabsContent>
        </Tabs>
      </ResizablePanel>
      <ResizableHandle withHandle aria-label="Resize resume and chat panes" />
      <ResizablePanel
        defaultSize="45%"
        minSize="30%"
        role="region"
        aria-label="Tailoring chat"
        className="flex min-h-0 min-w-0 flex-col"
      >
        <TailorChatPanel key={selectedResume?.id ?? `new-${tailorFreshSessionKey}`} />
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}
