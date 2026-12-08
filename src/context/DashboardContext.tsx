import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import type { Resume } from "@/lib/db/resume";
import type { ReasoningEffort } from "@/lib/ai/settings";
import type { AiModelEntry } from "@/lib/ai-models";

type TailorModelOverride = { baseURL: string; model: AiModelEntry };

export type DashboardContextValue = {
  currentView: string;
  setCurrentView: (view: string) => void;
  selectedResume: Resume | null;
  setSelectedResume: (resume: Resume | null) => void;
  /** Bumps when starting a fresh tailor session so chat remounts with empty state. */
  tailorFreshSessionKey: number;
  startNewTailorSession: () => void;
  tailorModelOverride: TailorModelOverride | undefined;
  setTailorModelOverride: (selection: TailorModelOverride | undefined) => void;
  tailorEffort: ReasoningEffort;
  setTailorEffort: (effort: ReasoningEffort) => void;
  /** Increments when something (e.g. chat finished) should trigger a PDF rebuild. */
  pdfRebuildNonce: number;
  requestPdfRebuild: () => void;
};

const DashboardContext = createContext<DashboardContextValue | undefined>(
  undefined,
);

export function DashboardProvider({ children }: { children: ReactNode }) {
  const [currentView, setCurrentView] = useState("");
  const [selectedResume, setSelectedResume] = useState<Resume | null>(null);
  const [tailorFreshSessionKey, setTailorFreshSessionKey] = useState(0);
  const [tailorModelOverride, setTailorModelOverride] = useState<TailorModelOverride>();
  const [tailorEffort, setTailorEffort] = useState<ReasoningEffort>("default");
  const [pdfRebuildNonce, setPdfRebuildNonce] = useState(0);

  const requestPdfRebuild = useCallback(() => {
    setPdfRebuildNonce((n) => n + 1);
  }, []);

  const startNewTailorSession = useCallback(() => {
    setSelectedResume(null);
    setTailorFreshSessionKey((k) => k + 1);
    setCurrentView("tailor");
  }, []);

  const value = useMemo<DashboardContextValue>(
    () => ({
      currentView,
      setCurrentView,
      selectedResume,
      setSelectedResume,
      tailorFreshSessionKey,
      startNewTailorSession,
      tailorModelOverride,
      setTailorModelOverride,
      tailorEffort,
      setTailorEffort,
      pdfRebuildNonce,
      requestPdfRebuild,
    }),
    [
      currentView,
      selectedResume,
      tailorFreshSessionKey,
      pdfRebuildNonce,
      startNewTailorSession,
      tailorModelOverride,
      tailorEffort,
      requestPdfRebuild,
    ],
  );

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
