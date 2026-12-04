import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { openUrl } from "@tauri-apps/plugin-opener";
import { Button } from "@/components/ui/button";
import { useUpdates } from "@/context/UpdateContext";

export const RELEASES_URL = "https://github.com/Vivek-Raman/Resume-Tailor/releases/latest";
export function UpdateSettingsSection() {
  const { state, controller, enabled, version, canInstall } = useUpdates();
  return <section className="space-y-4 border-t border-border pt-6" aria-label="Updates">
    <h2 className="font-medium">Updates</h2>
    <p className="text-sm text-muted-foreground">{version ? `Installed version ${version}` : "Development preview"}</p>
    {!enabled ? <p className="text-sm text-muted-foreground">Updates are disabled in development mode.</p> : <>
      {state.version && <p>Version {state.version} is available.</p>}
      {state.notes && <div className="max-h-80 overflow-auto space-y-3 text-sm [&_li]:ml-5 [&_ul]:list-disc [&_ol]:list-decimal [&_a]:underline [&_h2]:font-semibold">
        <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml components={{
          img: () => null,
          a: ({ href, children }) => href && /^https?:\/\//i.test(href) ? <a href={href} onClick={event => { event.preventDefault(); void openUrl(href); }}>{children}</a> : <span>{children}</span>,
        }}>{state.notes}</ReactMarkdown>
      </div>}
      {state.stage === "downloading" && <p role="status">Downloading… {state.total ? `${Math.min(100, Math.round(state.downloaded / state.total * 100))}%` : `${Math.round(state.downloaded / 1024)} KB`}</p>}
      {state.stage === "up-to-date" && <p role="status" className="text-sm">Resume Tailor is up to date.</p>}
      {["idle", "up-to-date", "checking"].includes(state.stage) && <Button variant="outline" disabled={state.stage === "checking"} onClick={() => void controller?.check()}>{state.stage === "checking" ? "Checking…" : "Check for updates"}</Button>}
      {canInstall && state.stage === "available" && <Button onClick={() => void controller?.download()}>Download update</Button>}
      {canInstall && state.stage === "downloaded" && <div className="space-y-3"><p className="text-sm">Installation closes and restarts Resume Tailor. Finish any AI requests or PDF compilation first.</p><Button onClick={() => void controller?.install()}>Install and restart</Button></div>}
      {!canInstall && <p className="text-sm">Use your package manager or download the latest installer. Linux in-app installation requires AppImage.</p>}
    </>}
    {state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
    <Button variant="link" className="px-0" onClick={() => void openUrl(RELEASES_URL)}>View releases on GitHub</Button>
  </section>;
}
