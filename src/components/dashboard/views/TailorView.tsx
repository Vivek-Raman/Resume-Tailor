"use client";
import { lazy, Suspense, useEffect, useState } from "react";
import { CodeXml, FileText } from "lucide-react";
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
  const [toolbar, setToolbar] = useState<HTMLDivElement | null>(null);
  const company = selectedResume?.company_name?.trim();
  useEffect(() => {
    setActiveTab("preview");
  }, [tailorFreshSessionKey]);

  return (
    <ResizablePanelGroup direction="horizontal" className="min-h-0 min-w-0 flex-1 overflow-hidden">
      <ResizablePanel
        defaultSize="55%"
        minSize="30%"
        role="region"
        aria-label={company ? `Resume for ${company}` : "Resume"}
        className="flex min-h-0 min-w-0 flex-col"
      >
        <Tabs
          value={activeTab}
          onValueChange={(tab) => {
            setActiveTab(tab);
            if (tab === "source") setSourceOpened(true);
          }}
          className="@container/resume min-h-0 flex-1 gap-0"
        >
          <div className="flex min-h-12 shrink-0 items-center gap-2 overflow-x-auto border-b px-2 py-1.5 @[18rem]/resume:px-3">
            <TabsList className="shrink-0" aria-label="Resume view">
              <TabsTrigger value="preview" aria-label="PDF preview">
                <FileText aria-hidden className="@[14rem]/resume:hidden" />
                <span className="hidden @[14rem]/resume:inline">Preview</span>
              </TabsTrigger>
              <TabsTrigger value="source" aria-label="LaTeX source">
                <CodeXml aria-hidden className="@[14rem]/resume:hidden" />
                <span className="hidden @[14rem]/resume:inline">Source</span>
              </TabsTrigger>
            </TabsList>
            <div ref={setToolbar} className="ms-auto flex shrink-0 items-center gap-1 @[18rem]/resume:gap-2" />
          </div>
          <TabsContent keepMounted value="preview" className="flex min-h-0 flex-col overflow-hidden data-hidden:hidden">
            <Suspense fallback={<TailorPanelFallback />}>
              <ResumePdfPanel toolbar={activeTab === "preview" ? toolbar : null} />
            </Suspense>
          </TabsContent>
          <TabsContent keepMounted value="source" className="flex min-h-0 flex-col overflow-hidden data-hidden:hidden">
            {sourceOpened && (
              <Suspense fallback={<TailorPanelFallback />}>
                <SourceEditor key={selectedResume?.id ?? "new"} toolbar={activeTab === "source" ? toolbar : null} />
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
