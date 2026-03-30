import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { pdfjs } from "react-pdf";
import pdfjsWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";

import { Toaster } from "@/components/ui/sonner";

pdfjs.GlobalWorkerOptions.workerSrc = pdfjsWorker;
import { TooltipProvider } from "@/components/ui/tooltip";
import { UserProvider } from "@/context/UserContext";
import { AppQueryProvider } from "@/lib/query-client";
import App from "./App";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <AppQueryProvider>
      <TooltipProvider>
        <UserProvider>
          <BrowserRouter>
            <App />
          </BrowserRouter>
          <Toaster richColors closeButton position="top-center" />
        </UserProvider>
      </TooltipProvider>
    </AppQueryProvider>
  </React.StrictMode>,
);
