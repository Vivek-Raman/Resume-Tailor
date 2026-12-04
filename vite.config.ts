import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

const host = process.env.TAURI_DEV_HOST;
const projectRoot = import.meta.dirname;

export default defineConfig(async () => ({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(projectRoot, "./src"),
      "monaco-editor/esm/vs": path.resolve(
        projectRoot,
        "./node_modules/monaco-editor/esm/vs"
      ),
    },
  },

  /** Monaco is huge; eager pre-bundle avoids on-demand optimize races → 504 Outdated Optimize Dep. */
  optimizeDeps: {
    include: ["monaco-editor", "@monaco-editor/react", "monaco-latex"],
    // Worker imports need Vite's worker transform rather than dependency bundling.
    exclude: [
      "monaco-editor/esm/vs/editor/editor.worker.js?worker",
      "monaco-editor/esm/vs/language/css/css.worker.js?worker",
      "monaco-editor/esm/vs/language/html/html.worker.js?worker",
      "monaco-editor/esm/vs/language/json/json.worker.js?worker",
      "monaco-editor/esm/vs/language/typescript/ts.worker.js?worker",
    ],
  },

  clearScreen: false,
  server: {
    warmup: {
      clientFiles: [
        "./src/main.tsx",
        "./src/lib/monaco-setup.ts",
        "./src/components/tailor/monaco-latex-editor.tsx",
        "./src/components/tailor/source-editor.tsx",
      ],
    },
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },
}));
