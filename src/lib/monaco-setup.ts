import { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor";
import { registerLaTeXLanguage } from "monaco-latex";

import EditorWorker from "monaco-editor/esm/vs/editor/editor.worker.js?worker";
import CssWorker from "monaco-editor/esm/vs/language/css/css.worker.js?worker";
import HtmlWorker from "monaco-editor/esm/vs/language/html/html.worker.js?worker";
import JsonWorker from "monaco-editor/esm/vs/language/json/json.worker.js?worker";
import TsWorker from "monaco-editor/esm/vs/language/typescript/ts.worker.js?worker";

function getWorker(_moduleId: string, label: string) {
  switch (label) {
    case "json":
      return new JsonWorker();
    case "css":
    case "scss":
    case "less":
      return new CssWorker();
    case "html":
    case "handlebars":
    case "razor":
      return new HtmlWorker();
    case "typescript":
    case "javascript":
      return new TsWorker();
    default:
      return new EditorWorker();
  }
}

Object.assign(globalThis, {
  MonacoEnvironment: { getWorker },
});

loader.config({ monaco });

if (!monaco.languages.getLanguages().some((l) => l.id === "latex")) {
  registerLaTeXLanguage(monaco);
}
