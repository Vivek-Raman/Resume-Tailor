import { DashboardInsetContent } from "@/components/dashboard/DashboardInsetContent";
import { DashboardSidebar } from "@/components/sidebar/DashboardSidebar";
import { DashboardProvider } from "@/context/DashboardContext";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { useSidebar } from "@/components/ui/sidebar-context";
import { cn } from "@/lib/utils";

function NavigationToggle() {
  const { isMobile, open } = useSidebar();
  return (
    <div className={cn("shrink-0", isMobile || !open ? "w-10 border-e border-sidebar-border bg-sidebar" : "w-0")}>
      <SidebarTrigger className="fixed start-1.5 top-3 z-20 text-sidebar-foreground" />
    </div>
  );
}

export function Dashboard() {
  return (
    <DashboardProvider>
      <SidebarProvider>
        <a href="#workspace-content" className="bg-background fixed left-3 top-3 z-50 -translate-y-20 rounded-md border px-4 py-2 text-sm focus:translate-y-0">Skip to workspace</a>
        <NavigationToggle />
        <DashboardSidebar />
        <SidebarInset className="editorial-surface text-foreground relative h-dvh min-w-0 overflow-hidden antialiased">
          <DashboardInsetContent />
        </SidebarInset>
      </SidebarProvider>
    </DashboardProvider>
  );
}
