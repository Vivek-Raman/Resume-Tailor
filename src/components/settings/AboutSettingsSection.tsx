import { openUrl } from "@tauri-apps/plugin-opener";
import { ExternalLink } from "lucide-react";

import { UpdateSettingsSection } from "./UpdateSettingsSection";

const AUTHOR_SITE = "https://vivekraman.dev?utm_source=resume-tailor";

export function AboutSettingsSection() {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <p className="text-foreground text-lg font-medium tracking-tight">
          Resume Tailor
        </p>
        <p className="text-muted-foreground text-sm">
          Desktop application
        </p>
      </div>
      <p className="text-muted-foreground text-sm leading-relaxed">
        Tailor your resume to job descriptions with AI assistance. Resume files and conversations are stored on this device.
      </p>
      <UpdateSettingsSection />
      <div className="space-y-2">
        <p className="text-muted-foreground text-sm font-medium">
          Author
        </p>
        <a
          href={AUTHOR_SITE}
          className="text-foreground inline-flex items-center gap-1.5 text-sm underline-offset-4 hover:underline"
          onClick={(e) => {
            e.preventDefault();
            void openUrl(AUTHOR_SITE);
          }}
        >
          vivekraman.dev
          <ExternalLink className="size-3.5 shrink-0 opacity-70" aria-hidden />
        </a>
      </div>
    </div>
  );
}
