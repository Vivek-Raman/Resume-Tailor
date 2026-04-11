import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Formats an ISO/SQLite datetime string as a locale-aware relative time
 * (e.g. "5 minutes ago") compared to `nowMs`.
 */
export function formatRelativeToNow(iso: string, nowMs: number): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return iso;

  const diffSec = (nowMs - t) / 1000;
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  const abs = Math.abs(diffSec);

  if (abs < 60) return rtf.format(-Math.round(diffSec), "second");
  if (abs < 3600) return rtf.format(-Math.round(diffSec / 60), "minute");
  if (abs < 86400) return rtf.format(-Math.round(diffSec / 3600), "hour");
  if (abs < 604800) return rtf.format(-Math.round(diffSec / 86400), "day");
  if (abs < 86400 * 30) return rtf.format(-Math.round(diffSec / 604800), "week");
  if (abs < 86400 * 365) {
    return rtf.format(-Math.round(diffSec / (86400 * 30)), "month");
  }
  return rtf.format(-Math.round(diffSec / (86400 * 365)), "year");
}
