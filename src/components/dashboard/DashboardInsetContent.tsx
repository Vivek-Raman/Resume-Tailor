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

  const view = (() => {
    switch (currentView) {
      case "tailor":
        return <TailorView />;
      case "":
      default:
        return <HomeView />;
    }
  })();

  return <div className="flex flex-1 flex-col px-4 py-10">{view}</div>;
}
