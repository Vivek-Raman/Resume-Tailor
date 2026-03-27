import "./App.css";

import { Navigate, Route, Routes } from "react-router-dom";

import { useUser } from "@/context/UserContext";
import { Dashboard } from "@/pages/Dashboard";
import { Settings } from "@/pages/Settings";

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
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/settings" element={<Settings />} />
    </Routes>
  );
}

export default App;
