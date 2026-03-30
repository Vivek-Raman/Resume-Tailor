import { useDashboard } from "@/context/DashboardContext";

import { HomeView } from "./views/HomeView";
import { PersonaView } from "./views/PersonaView";
import { TailorView } from "./views/TailorView";

export function DashboardInsetContent() {
  const { currentView } = useDashboard();

  if (currentView === "persona") {
    return (
      <div className="flex h-svh min-h-0 flex-col">
        <PersonaView />
      </div>
    );
  }

  if (currentView === "tailor") {
    return (
      <div className="flex h-svh min-h-0 flex-col">
        <TailorView />
      </div>
    );
  }

  const view = (() => {
    switch (currentView) {
      case "":
      default:
        return <HomeView />;
    }
  })();

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-5 py-10 md:px-10 md:py-16">
      {view}
    </div>
  );
}
