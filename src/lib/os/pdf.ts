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

export async function renderResumePdf(data: Uint8Array) {
  ensurePdfjsWorker();
  const loadingTask = getDocument({ data });
  try {
    const pdf = await loadingTask.promise;
    const pageImages: string[] = [];
    const canvas = document.createElement("canvas");
    try {
      // A valid resume has one page. Include the first overflow page when present.
      for (let number = 1; number <= Math.min(pdf.numPages, 2); number++) {
        const page = await pdf.getPage(number);
        const { width, height } = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({
          scale: Math.min(2, 1800 / Math.max(width, height)),
        });
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await page.render({ canvas, viewport }).promise;
        const pngBase64 = canvas.toDataURL("image/png").split(",")[1];
        if (!pngBase64) throw new Error(`Could not encode PDF page ${number} as PNG`);
        pageImages.push(pngBase64);
      }
    } catch (error) {
      console.warn("Could not render resume PDF for visual review", error);
    } finally {
      canvas.width = canvas.height = 0;
    }
    return { pageCount: pdf.numPages, pageImages };
  } finally {
    await loadingTask.destroy();
  }
}
