import "./App.css";

import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import { useUser } from "@/context/UserContext";
import { Dashboard } from "@/pages/Dashboard";

const Settings = lazy(() =>
  import("@/pages/Settings").then((m) => ({ default: m.Settings })),
);

function RouteFallback() {
  return (
    <div className="text-muted-foreground flex min-h-svh items-center justify-center text-sm">
      Loading…
    </div>
  );
}

function RootRedirect() {
  const { apiKeyConfigured } = useUser();
  if (apiKeyConfigured === null) {
    return null;
  }
  if (apiKeyConfigured) {
    return <Navigate to="/dashboard" replace />;
  }
  return <Navigate to="/settings" replace />;
}

function App() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/settings" element={<Settings />} />
      </Routes>
    </Suspense>
  );
}

export default App;
