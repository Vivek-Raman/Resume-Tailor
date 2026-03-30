import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from "react";

import type { Resume } from "@/lib/db/resume";

export type DashboardContextValue = {
  currentView: string;
  setCurrentView: (view: string) => void;
  selectedResume: Resume | null;
  setSelectedResume: (resume: Resume | null) => void;
  /** Bumps when starting a fresh tailor session so chat remounts with empty state. */
  tailorFreshSessionKey: number;
  startNewTailorSession: () => void;
};

const DashboardContext = createContext<DashboardContextValue | undefined>(
  undefined,
);

export function DashboardProvider({ children }: { children: ReactNode }) {
  const [currentView, setCurrentView] = useState("");
  const [selectedResume, setSelectedResume] = useState<Resume | null>(null);
  const [tailorFreshSessionKey, setTailorFreshSessionKey] = useState(0);

  const startNewTailorSession = () => {
    setSelectedResume(null);
    setTailorFreshSessionKey((k) => k + 1);
    setCurrentView("tailor");
  };

  const value: DashboardContextValue = {
    currentView,
    setCurrentView,
    selectedResume,
    setSelectedResume,
    tailorFreshSessionKey,
    startNewTailorSession,
  };

  return (
    <DashboardContext.Provider value={value}>
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard(): DashboardContextValue {
  const ctx = useContext(DashboardContext);
  if (ctx === undefined) {
    throw new Error("useDashboard must be used within DashboardProvider");
  }
  return ctx;
}
