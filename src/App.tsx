import "./App.css";

import { lazy, Suspense, useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import { useSystemTheme } from "@/hooks/use-system-theme";
import { useUser } from "@/context/UserContext";
import { Dashboard } from "@/pages/Dashboard";

const Settings = lazy(() =>
  import("@/pages/Settings").then((m) => ({ default: m.Settings })),
);

function RouteFallback() {
  return (
    <div role="status" className="text-muted-foreground flex min-h-svh items-center justify-center text-sm">
      Loading…
    </div>
  );
}

function RootRedirect() {
  const { apiKeyConfigured } = useUser();
  if (apiKeyConfigured === null) {
    return <RouteFallback />;
  }
  if (apiKeyConfigured) {
    return <Navigate to="/dashboard" replace />;
  }
  return <Navigate to="/settings" replace />;
}

function App() {
  const dark = useSystemTheme();
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
  }, [dark]);
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export default App;
