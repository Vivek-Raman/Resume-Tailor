"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CheckIcon, CopyIcon } from "lucide-react";
import type { HTMLAttributes } from "react";
import { useCallback, useState } from "react";

export type CodeBlockProps = HTMLAttributes<HTMLDivElement> & {
  code: string;
  /** Label only; content is plain text (no highlighter). */
  language?: string;
  /** Ignored; kept for compatibility with older call sites. */
  showLineNumbers?: boolean;
};

export function CodeBlock({
  code,
  language = "text",
  className,
  showLineNumbers: _showLineNumbers,
  ...props
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  }, [code]);

  return (
    <div
      className={cn(
        "relative w-full overflow-hidden rounded-md border bg-muted/40 text-foreground",
        className,
      )}
      data-language={language}
      {...props}
    >
      <div className="flex items-center justify-between gap-2 border-b border-border/80 bg-muted/60 px-3 py-2 text-muted-foreground text-xs">
        <span className="truncate font-mono text-[0.6875rem] uppercase tracking-wide">
          {language}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-7 shrink-0"
          onClick={() => void copy()}
          aria-label="Copy code"
        >
          {copied ? (
            <CheckIcon className="size-3.5" />
          ) : (
            <CopyIcon className="size-3.5" />
          )}
        </Button>
      </div>
      <pre className="m-0 max-h-[min(24rem,70vh)] overflow-auto p-4 font-mono text-sm leading-relaxed whitespace-pre text-foreground">
        <code>{code}</code>
      </pre>
    </div>
  );
}
