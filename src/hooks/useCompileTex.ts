import { Command, type ChildProcess } from "@tauri-apps/plugin-shell";
import { useCallback } from "react";

/**
 * Compiles `main.tex` in the given directory; Tectonic writes `main.pdf` there
 * (`--outdir` is the project dir, same as the input file’s directory).
 */
export function useCompileTex() {
  return useCallback(
    async (texProjectDirectory: string): Promise<ChildProcess<string>> => {
      const command = Command.sidecar(
        "bin/tectonic",
        ["--outdir", ".", "main.tex"],
        { cwd: texProjectDirectory },
      );
      return command.execute();
    },
    [],
  );
}
