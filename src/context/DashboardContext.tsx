import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from "react";

export type DashboardContextValue = {
  currentView: string;
  setCurrentView: (view: string) => void;
};

const DashboardContext = createContext<DashboardContextValue | undefined>(
  undefined,
);

export function DashboardProvider({ children }: { children: ReactNode }) {
  const [currentView, setCurrentView] = useState("");

  const value: DashboardContextValue = {
    currentView,
    setCurrentView,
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
