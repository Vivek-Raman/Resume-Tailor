"use client";

import { cn } from "@/lib/utils";
import type { UIMessage } from "ai";
import type { Components } from "react-markdown";
import ReactMarkdown from "react-markdown";
import type { HTMLAttributes, ReactNode } from "react";
import { memo } from "react";
import remarkGfm from "remark-gfm";

export type MessageProps = HTMLAttributes<HTMLDivElement> & {
  from: UIMessage["role"];
};

export const Message = ({ className, from, ...props }: MessageProps) => (
  <div
    className={cn(
      "group flex w-full max-w-[95%] flex-col gap-2",
      from === "user" ? "is-user ml-auto justify-end" : "is-assistant",
      className,
    )}
    {...props}
  />
);

export type MessageContentProps = HTMLAttributes<HTMLDivElement>;

export const MessageContent = ({
  children,
  className,
  ...props
}: MessageContentProps) => (
  <div
    className={cn(
      "is-user:dark flex w-fit min-w-0 max-w-full flex-col gap-2 overflow-hidden text-sm",
      "group-[.is-user]:ml-auto group-[.is-user]:rounded-lg group-[.is-user]:bg-secondary group-[.is-user]:px-4 group-[.is-user]:py-3 group-[.is-user]:text-foreground",
      "group-[.is-assistant]:text-foreground",
      className,
    )}
    {...props}
  >
    {children}
  </div>
);

export type MessageResponseProps = HTMLAttributes<HTMLDivElement> & {
  children?: ReactNode;
  /** When true, parses `children` as Markdown (assistant replies). */
  markdown?: boolean;
};

const markdownComponents: Components = {
  p: ({ children }) => (
    <p className="mb-2 leading-relaxed last:mb-0">{children}</p>
  ),
  h1: ({ children }) => (
    <h1 className="mb-2 font-semibold text-base last:mb-0">{children}</h1>
  ),
  h2: ({ children }) => (
    <h2 className="mb-2 font-semibold text-[0.9375rem] last:mb-0">{children}</h2>
  ),
  h3: ({ children }) => (
    <h3 className="mb-2 font-semibold text-sm last:mb-0">{children}</h3>
  ),
  ul: ({ children }) => (
    <ul className="mb-2 list-disc pl-5 last:mb-0 [&_ul]:my-1 [&_ol]:my-1">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="mb-2 list-decimal pl-5 last:mb-0 [&_ul]:my-1 [&_ol]:my-1">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="mb-1 last:mb-0">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="border-border/60 mb-2 border-l-2 pl-4 text-muted-foreground last:mb-0">
      {children}
    </blockquote>
  ),
  a: ({ href, children }) => (
    <a
      href={href}
      className="text-primary underline underline-offset-2"
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
    </a>
  ),
  code: ({ className, children, ...rest }) => {
    const inline = !className?.includes("language-");
    if (inline) {
      return (
        <code
          className="rounded bg-muted px-1 py-px font-mono text-[0.8125rem]"
          {...rest}
        >
          {children}
        </code>
      );
    }
    return (
      <code
        className={cn(
          "block overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs",
          className,
        )}
        {...rest}
      >
        {children}
      </code>
    );
  },
  pre: ({ children }) => (
    <pre className="mb-2 overflow-x-auto last:mb-0">{children}</pre>
  ),
  hr: () => <hr className="border-border/60 my-3" />,
  table: ({ children }) => (
    <div className="mb-2 overflow-x-auto last:mb-0">
      <table className="w-full border-collapse border border-border text-sm">
        {children}
      </table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border border-border bg-muted/50 px-2 py-1.5 text-left font-medium">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border border-border px-2 py-1.5 align-top">{children}</td>
  ),
};

/** Renders message text; set `markdown` for assistant Markdown output. */
export const MessageResponse = memo(
  ({
    className,
    children,
    markdown = false,
    ...props
  }: MessageResponseProps) => {
    if (markdown && typeof children === "string") {
      return (
        <div
          className={cn(
            "break-words [word-break:break-word] [&>*:first-child]:mt-0 [&>*:last-child]:mb-0",
            className,
          )}
          {...props}
        >
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={markdownComponents}
          >
            {children}
          </ReactMarkdown>
        </div>
      );
    }
    return (
      <div
        className={cn(
          "whitespace-pre-wrap break-words [word-break:break-word]",
          className,
        )}
        {...props}
      >
        {children}
      </div>
    );
  },
);

MessageResponse.displayName = "MessageResponse";
