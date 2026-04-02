import { DashboardInsetContent } from "@/components/dashboard/DashboardInsetContent";
import { DashboardSidebar } from "@/components/sidebar/DashboardSidebar";
import { DashboardProvider } from "@/context/DashboardContext";
import { useSidebar } from "@/components/ui/sidebar-context";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";

function InsetSidebarOpenButton() {
  const { isMobile, open, openMobile } = useSidebar();
  const sidebarHidden = isMobile ? !openMobile : !open;
  if (!sidebarHidden) return null;

  return (
    <div className="pointer-events-none absolute left-0 top-0 z-20 p-2 md:p-3">
      <div className="pointer-events-auto">
        <SidebarTrigger />
      </div>
    </div>
  );
}

export function Dashboard() {
  return (
    <DashboardProvider>
      <SidebarProvider>
        <DashboardSidebar />
        <SidebarInset className="editorial-surface text-foreground relative min-w-0 antialiased bg-transparent">
          <InsetSidebarOpenButton />
          <DashboardInsetContent />
        </SidebarInset>
      </SidebarProvider>
    </DashboardProvider>
  );
}
