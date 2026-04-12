"use client";

import "@/lib/monaco-setup";
import Editor from "@monaco-editor/react";

export function MonacoLatexEditor({
  value,
  onChange,
  theme,
  wordWrapEnabled,
}: {
  value: string;
  onChange: (v: string) => void;
  theme: "vs-dark" | "vs";
  wordWrapEnabled: boolean;
}) {
  return (
    <Editor
      height="100%"
      className="min-h-0"
      theme={theme}
      defaultLanguage="latex"
      value={value}
      onChange={(v) => onChange(v ?? "")}
      options={{
        minimap: { enabled: false },
        wordWrap: wordWrapEnabled ? "on" : "off",
        scrollBeyondLastLine: false,
        fontSize: 13,
        tabSize: 2,
        automaticLayout: true,
      }}
    />
  );
}
