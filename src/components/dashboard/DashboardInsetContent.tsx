import { lazy, Suspense } from "react";

import { useDashboard } from "@/context/DashboardContext";

import { HomeView } from "./views/HomeView";

const PersonaView = lazy(() =>
  import("./views/PersonaView").then((m) => ({ default: m.PersonaView })),
);
const InstructionsView = lazy(() =>
  import("./views/InstructionsView").then((m) => ({
    default: m.InstructionsView,
  })),
);
const TailorView = lazy(() =>
  import("./views/TailorView").then((m) => ({ default: m.TailorView })),
);

function DashboardViewFallback() {
  return (
    <div className="text-muted-foreground flex min-h-0 flex-1 items-center justify-center text-sm">
      Loading…
    </div>
  );
}

export function DashboardInsetContent() {
  const { currentView } = useDashboard();

  return (
    <div id="workspace-content" tabIndex={-1} className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden outline-none">
      <Suspense fallback={<DashboardViewFallback />}>
        {currentView === "persona" ? (
          <PersonaView />
        ) : currentView === "instructions" ? (
          <InstructionsView />
        ) : currentView === "tailor" ? (
          <TailorView />
        ) : (
          <HomeView />
        )}
      </Suspense>
    </div>
  );
}
