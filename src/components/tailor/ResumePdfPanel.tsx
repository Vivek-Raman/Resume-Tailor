import { save } from "@tauri-apps/plugin-dialog";
import { readFile, writeFile } from "@tauri-apps/plugin-fs";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import pdfjsWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { toast } from "sonner";

import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDashboard } from "@/context/DashboardContext";
import { useCompileTex } from "@/hooks/useCompileTex";
import {
  APP_DOCS_DIR,
  APP_DOCS_FOLDER_NAME,
  copyResumeMainTexToTemplate,
  fileExistsInDocs,
  initDirectoriesInDocs,
  listTemplateFilenamesInDocs,
} from "@/lib/os/fs";
import { notifyError } from "@/lib/notify-error";
import {
  Download,
  FolderOpen,
  MoreVertical,
  RefreshCw,
  Save,
} from "lucide-react";

pdfjs.GlobalWorkerOptions.workerSrc = pdfjsWorker;

export function ResumePdfPanel() {
  const { selectedResume, pdfRebuildNonce } = useDashboard();
  const compileTex = useCompileTex();
  const [pdfData, setPdfData] = useState<Uint8Array | null>(null);
  const [pdfViewKey, setPdfViewKey] = useState(0);
  const [numPages, setNumPages] = useState<number | null>(null);
  const [pageWidth, setPageWidth] = useState(640);
  const previewScrollRef = useRef<HTMLDivElement>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);

  const [saveTemplateOpen, setSaveTemplateOpen] = useState(false);
  const [templateFiles, setTemplateFiles] = useState<string[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<string>("");
  const [saveTemplateBusy, setSaveTemplateBusy] = useState(false);
  const [resumeHasMainTex, setResumeHasMainTex] = useState(false);

  const rebuildPdf = useCallback(async () => {
    const resumeId = selectedResume?.id;
    if (resumeId == null) {
      setPdfData(null);
      setNumPages(null);
      setPdfError(null);
      return;
    }

    setPdfBusy(true);
    setPdfError(null);
    setPdfData(null);
    setNumPages(null);
    const reportPdfError = (message: string) => {
      setPdfError(message);
      notifyError(message);
    };
    try {
      await initDirectoriesInDocs();
      const result = await compileTex(`${APP_DOCS_DIR}/resumes/${resumeId}`);
      if (result.code !== 0) {
        reportPdfError(
          (result.stderr || result.stdout || "").trim() ||
            `Tectonic exited with code ${result.code}`,
        );
        setPdfData(null);
        return;
      }
      const pdfRel = `resumes/${resumeId}/main.pdf`;
      if (!(await fileExistsInDocs(pdfRel))) {
        reportPdfError(
          "Expected main.pdf after compile, but the file was not found.",
        );
        setPdfData(null);
        return;
      }
      const bytes = await readFile(`${APP_DOCS_DIR}/${pdfRel}`);
      setPdfData(new Uint8Array(bytes));
      setPdfViewKey((k) => k + 1);
    } catch (e) {
      reportPdfError(e instanceof Error ? e.message : String(e));
      setPdfData(null);
    } finally {
      setPdfBusy(false);
    }
  }, [compileTex, selectedResume?.id]);

  useEffect(() => {
    void rebuildPdf();
  }, [rebuildPdf, selectedResume?.id, pdfRebuildNonce]);

  useEffect(() => {
    const resumeId = selectedResume?.id;
    if (resumeId == null) {
      setResumeHasMainTex(false);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        await initDirectoriesInDocs();
        const has = await fileExistsInDocs(`resumes/${resumeId}/main.tex`);
        if (!cancelled) setResumeHasMainTex(has);
      } catch {
        if (!cancelled) setResumeHasMainTex(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedResume?.id]);

  useEffect(() => {
    if (!pdfData) return;
    const el = previewScrollRef.current;
    if (!el) return;
    const apply = () => {
      const w = el.clientWidth;
      if (w > 0) setPageWidth(Math.floor(w));
    };
    apply();
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w > 0) setPageWidth(Math.floor(w));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [pdfData]);

  const handlePdfLoadError = useCallback((err: Error) => {
    const message = err.message || "Failed to load PDF preview.";
    setPdfError(message);
    notifyError(message);
    setPdfData(null);
    setNumPages(null);
  }, []);

  const pdfFile = useMemo(() => {
    if (!pdfData) return null;
    return new Blob([new Uint8Array(pdfData)], { type: "application/pdf" });
  }, [pdfData]);

  const openSaveTemplateDialog = useCallback(async () => {
    const resumeId = selectedResume?.id;
    if (resumeId == null) return;
    try {
      await initDirectoriesInDocs();
      const names = await listTemplateFilenamesInDocs();
      const hasMain = await fileExistsInDocs(`resumes/${resumeId}/main.tex`);
      setResumeHasMainTex(hasMain);
      setTemplateFiles(names);
      setSelectedTemplate(names[0] ?? "");
      setSaveTemplateOpen(true);
    } catch (e) {
      notifyError(e instanceof Error ? e.message : String(e));
    }
  }, [selectedResume?.id]);

  const confirmSaveAsTemplate = useCallback(async () => {
    const resumeId = selectedResume?.id;
    if (resumeId == null || !selectedTemplate) return;
    setSaveTemplateBusy(true);
    try {
      await initDirectoriesInDocs();
      await copyResumeMainTexToTemplate(resumeId, selectedTemplate);
      toast.success(`Updated template “${selectedTemplate}”.`);
      setSaveTemplateOpen(false);
    } catch (e) {
      notifyError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaveTemplateBusy(false);
    }
  }, [selectedResume?.id, selectedTemplate]);

  const revealMainTexInExplorer = useCallback(async () => {
    const resumeId = selectedResume?.id;
    if (resumeId == null) return;
    const mainTexPath = `${APP_DOCS_DIR}/resumes/${resumeId}/main.tex`;
    try {
      await initDirectoriesInDocs();
      if (!(await fileExistsInDocs(`resumes/${resumeId}/main.tex`))) {
        notifyError("This resume has no main.tex yet.");
        return;
      }
      await revealItemInDir(mainTexPath);
    } catch (e) {
      notifyError(e instanceof Error ? e.message : String(e));
    }
  }, [selectedResume?.id]);

  const downloadPdf = useCallback(async () => {
    const resumeId = selectedResume?.id;
    if (resumeId == null) return;
    try {
      const path = await save({
        title: "Save tailored resume PDF",
        defaultPath: `resume.pdf`,
        filters: [{ name: "PDF", extensions: ["pdf"] }],
      });
      if (path == null) return;
      const bytes = await readFile(
        `${APP_DOCS_DIR}/resumes/${resumeId}/main.pdf`,
      );
      await writeFile(path, new Uint8Array(bytes));
    } catch (e) {
      notifyError(e instanceof Error ? e.message : String(e));
    }
  }, [selectedResume?.id]);

  const canSaveAsTemplate =
    selectedResume != null &&
    templateFiles.length > 0 &&
    selectedTemplate !== "" &&
    resumeHasMainTex;

  return (
    <div className="bg-muted/10 flex h-full min-h-0 min-w-0 flex-col">
      <div className="border-border flex shrink-0 items-center justify-between gap-2 border-b px-3 py-2">
        <span className="text-muted-foreground truncate text-xs font-medium tracking-wide uppercase">
          PDF preview
        </span>
        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="h-8 gap-1.5"
            disabled={pdfBusy || selectedResume == null || pdfData == null}
            onClick={() => void downloadPdf()}
          >
            <Download className="size-3.5" aria-hidden />
            Download
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="h-8 gap-1.5"
            disabled={pdfBusy || selectedResume == null}
            onClick={() => void rebuildPdf()}
          >
            <RefreshCw
              className={`size-3.5 ${pdfBusy ? "animate-spin" : ""}`}
              aria-hidden
            />
            Rebuild
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="h-8 shrink-0"
                disabled={pdfBusy || selectedResume == null}
                aria-label="More PDF actions"
              >
                <MoreVertical className="size-3.5" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-40">
              <DropdownMenuItem
                disabled={!resumeHasMainTex}
                onSelect={() => void revealMainTexInExplorer()}
              >
                <FolderOpen className="size-3.5" aria-hidden />
                Reveal source
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void openSaveTemplateDialog()}>
                <Save className="size-3.5" aria-hidden />
                Save as template
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <Dialog open={saveTemplateOpen} onOpenChange={setSaveTemplateOpen}>
        <DialogContent showCloseButton={!saveTemplateBusy}>
          <DialogHeader>
            <DialogTitle>Save as template</DialogTitle>
            <DialogDescription>
              Replace the selected file in your template folder with this
              resume&apos;s{" "}
              <code className="text-foreground text-xs">main.tex</code>. This
              cannot be undone from the app.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2 py-1">
            <Label htmlFor="template-file">Template file</Label>
            <Select
              value={selectedTemplate}
              onValueChange={setSelectedTemplate}
              disabled={templateFiles.length <= 1}
            >
              <SelectTrigger id="template-file" size="sm" className="w-full">
                <SelectValue placeholder="Select a template file" />
              </SelectTrigger>
              <SelectContent>
                {templateFiles.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {templateFiles.length === 0 ? (
              <p className="text-destructive text-sm">
                No files found in the template folder. Add files under{" "}
                <code className="text-xs">
                  Documents/{APP_DOCS_FOLDER_NAME}/template
                </code>
                .
              </p>
            ) : null}
            {templateFiles.length > 0 && !resumeHasMainTex ? (
              <p className="text-destructive text-sm">
                This resume has no <code className="text-xs">main.tex</code>{" "}
                yet. Add or compile one before saving as a template.
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={saveTemplateBusy}
              onClick={() => setSaveTemplateOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={saveTemplateBusy || !canSaveAsTemplate}
              onClick={() => void confirmSaveAsTemplate()}
            >
              {saveTemplateBusy ? "Saving…" : "Confirm"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="relative min-h-0 flex-1">
        {selectedResume == null ? (
          <div className="text-muted-foreground absolute inset-0 flex items-center justify-center px-4 text-center text-sm">
            To get started, enter the job description in the chat.
          </div>
        ) : pdfBusy && pdfData === null ? (
          <div className="text-muted-foreground absolute inset-0 flex items-center justify-center text-sm">
            Building PDF…
          </div>
        ) : pdfError ? (
          <div className="text-destructive absolute inset-0 overflow-auto p-4 font-mono text-xs whitespace-pre-wrap">
            {pdfError}
          </div>
        ) : pdfData ? (
          <div
            ref={previewScrollRef}
            className="absolute inset-0 overflow-auto px-2 py-2"
          >
            <Document
              key={`pdf-${selectedResume?.id ?? "none"}-${pdfRebuildNonce}-${pdfViewKey}`}
              file={pdfFile}
              onLoadSuccess={({ numPages: n }) => setNumPages(n)}
              onLoadError={handlePdfLoadError}
            >
              {numPages != null
                ? Array.from({ length: numPages }, (_, i) => (
                    <Page
                      key={i + 1}
                      pageNumber={i + 1}
                      width={pageWidth}
                      className="bg-background mb-3 shadow-sm last:mb-0"
                    />
                  ))
                : null}
            </Document>
          </div>
        ) : (
          <div className="text-muted-foreground absolute inset-0 flex items-center justify-center px-4 text-center text-sm">
            No preview yet. Add main.tex to this resume&apos;s folder and
            rebuild.
          </div>
        )}
      </div>
    </div>
  );
}
