import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { UserProvider } from "@/context/UserContext";
import { AppQueryProvider } from "@/context/query-client";
import App from "./App";
import { UpdateProvider } from "@/context/UpdateContext";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <AppQueryProvider>
      <TooltipProvider>
        <UserProvider>
          <UpdateProvider>
          <BrowserRouter>
            <App />
          </BrowserRouter>
          </UpdateProvider>
          <Toaster richColors closeButton position="bottom-right" />
        </UserProvider>
      </TooltipProvider>
    </AppQueryProvider>
  </React.StrictMode>,
);
