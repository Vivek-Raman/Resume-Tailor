import { useCallback } from "react";

import { compileTexProject } from "@/lib/os/pdf";

/**
 * Compiles `main.tex` in the given directory; Tectonic writes `main.pdf` there
 * (`--outdir` is the project dir, same as the input file’s directory).
 */
export function useCompileTex() {
  return useCallback(
    (texProjectDirectory: string) => compileTexProject(texProjectDirectory),
    [],
  );
}
