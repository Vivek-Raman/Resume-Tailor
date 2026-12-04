import { DashboardInsetContent } from "@/components/dashboard/DashboardInsetContent";
import { DashboardSidebar } from "@/components/sidebar/DashboardSidebar";
import { DashboardProvider, useDashboard } from "@/context/DashboardContext";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";

function WorkspaceHeader() {
  const { currentView, selectedResume } = useDashboard();
  const title = currentView === "tailor"
    ? selectedResume?.company_name?.trim() || "New resume"
    : currentView === "persona" ? "Persona"
    : currentView === "instructions" ? "Instructions" : "Workspace";
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b px-4">
      <SidebarTrigger />
      {currentView === "tailor" ? (
        <h1 className="min-w-0 truncate text-sm font-medium">{title}</h1>
      ) : (
        <span className="min-w-0 truncate text-sm font-medium">{title}</span>
      )}
      {currentView === "tailor" && <span className="text-muted-foreground ml-auto shrink-0 text-xs">Tailor resume</span>}
    </header>
  );
}

export function Dashboard() {
  return (
    <DashboardProvider>
      <SidebarProvider>
        <a href="#workspace-content" className="bg-background fixed left-3 top-3 z-50 -translate-y-20 rounded-md border px-4 py-2 text-sm focus:translate-y-0">Skip to workspace</a>
        <DashboardSidebar />
        <SidebarInset className="editorial-surface text-foreground relative h-dvh min-w-0 overflow-hidden antialiased">
          <WorkspaceHeader />
          <DashboardInsetContent />
        </SidebarInset>
      </SidebarProvider>
    </DashboardProvider>
  );
}
