import { APICallError } from "ai";
import { toast, type ExternalToast } from "sonner";

export function normalizeError(error: unknown, fallback: string): string {
  if (error instanceof Error) return error.message;
  if (error != null && error !== "") {
    return String(error);
  }
  return fallback;
}

/**
 * User-visible string for any thrown value (incl. AI SDK HTTP errors with status/body).
 */
export function formatErrorMessage(
  error: unknown,
  fallback = "Something went wrong.",
): string {
  if (APICallError.isInstance(error)) {
    const parts: string[] = [];
    if (error.message?.trim()) {
      parts.push(error.message.trim());
    }
    if (error.statusCode != null) {
      parts.push(`HTTP ${error.statusCode}`);
    }
    const body = error.responseBody?.trim();
    if (body) {
      const short = body.length > 400 ? `${body.slice(0, 400)}…` : body;
      const head = short.slice(0, 48);
      if (!parts.some((p) => p.includes(head))) {
        parts.push(short);
      }
    }
    const out = parts.join(" ").trim();
    return out || fallback;
  }
  if (error instanceof Error) {
    const m = error.message?.trim();
    if (m) return m;
    return error.name && error.name !== "Error" ? error.name : fallback;
  }
  return normalizeError(error, fallback);
}

export function notifyError(message: string, options?: ExternalToast): void {
  toast.error(message, options);
}

export function notifyErrorFromUnknown(
  error: unknown,
  options?: ExternalToast,
): void {
  notifyError(formatErrorMessage(error), options);
}
