import packageJson from "../../../package.json";

export function AboutSettingsSection() {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <p className="text-foreground text-lg font-medium tracking-tight">
          Resume Tailor
        </p>
        <p className="text-muted-foreground text-sm">
          Version {packageJson.version}
        </p>
      </div>
      <p className="text-muted-foreground text-sm leading-relaxed">
        Tailor your resume to job descriptions with local AI assistance.
      </p>
      <div className="space-y-2">
        <p className="text-muted-foreground text-[0.65rem] font-medium tracking-[0.2em] uppercase">
          Author
        </p>
        <a
          href="https://vivekraman.dev"
          target="_blank"
          rel="noopener noreferrer"
          className="text-foreground text-sm underline-offset-4 hover:underline"
        >
          vivekraman.dev
        </a>
      </div>
    </div>
  );
}
