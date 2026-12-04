import { appLifecycle } from "@/lib/app-lifecycle";
import { Command, type ChildProcess } from "@tauri-apps/plugin-shell";
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import pdfjsWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

/**
 * Compiles `main.tex` in the given directory; Tectonic writes `main.pdf` there
 * (`--outdir` is the project dir, same as the input file’s directory).
 */
export function compileTexProject(
  texProjectDirectory: string,
): Promise<ChildProcess<string>> {
  const command = Command.sidecar(
    "bin/tectonic",
    ["--outdir", ".", "main.tex"],
    { cwd: texProjectDirectory },
  );
  return appLifecycle.work("PDF compilation", () => command.execute());
}

let pdfjsWorkerSrcConfigured = false;

function ensurePdfjsWorker() {
  if (!pdfjsWorkerSrcConfigured) {
    GlobalWorkerOptions.workerSrc = pdfjsWorker;
    pdfjsWorkerSrcConfigured = true;
  }
}

/** Loads the PDF in memory long enough to read {@link PDFDocumentProxy.numPages}. */
export async function getPdfPageCount(data: Uint8Array): Promise<number> {
  ensurePdfjsWorker();
  const loadingTask = getDocument({ data });
  const pdf = await loadingTask.promise;
  return pdf.numPages;
}
