"use client";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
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
  const [activeTab, setActiveTab] = useState("chat");
  const [sourceOpened, setSourceOpened] = useState(false);
  useEffect(() => { setActiveTab("chat"); }, [tailorFreshSessionKey]);
  const workspaceRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width >= 760) setActiveTab((tab) => tab === "preview" ? "chat" : tab);
    });
    if (workspaceRef.current) observer.observe(workspaceRef.current);
    return () => observer.disconnect();
  }, []);
  // Keep chat and source mounted while changing tabs so drafts and responses survive.
  return (
    <div ref={workspaceRef} className="@container/tailor flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <Tabs value={activeTab} onValueChange={(tab) => { setActiveTab(tab); if (tab === "source") setSourceOpened(true); }} className="flex min-h-0 flex-1 flex-col gap-0">
        <div className="shrink-0 border-b px-3">
          <TabsList variant="line" className="h-11 gap-1" aria-label="Resume workspace">
            <TabsTrigger value="chat" className="px-4">Chat</TabsTrigger>
            <TabsTrigger value="preview" className="px-4 @min-[760px]/tailor:hidden">PDF preview</TabsTrigger>
            <TabsTrigger value="source" className="px-4">LaTeX source</TabsTrigger>
          </TabsList>
        </div>
        <ResizablePanelGroup data-workspace-tab={activeTab} direction="horizontal" className="tailor-panels flex min-h-0 min-w-0 flex-1 overflow-hidden">
          <ResizablePanel defaultSize="55%" minSize="30%" className="min-h-0 min-w-0">
            <Suspense fallback={<TailorPanelFallback />}><TabsContent forceMount value="preview" className="m-0 flex min-h-0 flex-1 flex-col"><ResumePdfPanel /></TabsContent></Suspense>
          </ResizablePanel>
          <ResizableHandle withHandle className="@max-[759px]/tailor:hidden" aria-label="Resize PDF preview and editor" />
          <ResizablePanel defaultSize="45%" minSize="30%" className="flex min-h-0 min-w-0 flex-col">
            <TabsContent forceMount value="source" className="m-0 flex min-h-0 flex-1 flex-col overflow-hidden data-[state=inactive]:hidden">
              {sourceOpened && <Suspense fallback={<TailorPanelFallback />}><SourceEditor key={selectedResume?.id ?? "new"} /></Suspense>}
            </TabsContent>
            <TabsContent forceMount value="chat" className={`m-0 flex min-h-0 flex-1 flex-col overflow-hidden ${activeTab === "source" ? "hidden" : ""}`}>
              <TailorChatPanel key={selectedResume?.id ?? `new-${tailorFreshSessionKey}`} />
            </TabsContent>
          </ResizablePanel>
        </ResizablePanelGroup>
      </Tabs>
    </div>
  );
}
