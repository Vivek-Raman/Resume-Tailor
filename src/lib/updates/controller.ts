import type { DownloadEvent } from "@tauri-apps/plugin-updater";

export type UpdateHandle = {
  version: string;
  body?: string;
  download: (progress: (event: DownloadEvent) => void, options: { timeout: number }) => Promise<void>;
  install: () => Promise<void>;
  close: () => Promise<void>;
};
export type UpdateState = {
  stage: "idle" | "checking" | "up-to-date" | "available" | "downloading" | "downloaded" | "preparing" | "installing" | "restart-required";
  version?: string;
  notes?: string;
  downloaded: number;
  total?: number;
  error?: string;
};
type Dependencies = {
  check: () => Promise<UpdateHandle | null>;
  prepare: () => Promise<() => void>;
  restart: () => Promise<void>;
};

export class UpdateController {
  private state: UpdateState = { stage: "idle", downloaded: 0 };
  private listeners = new Set<() => void>();
  private resource: UpdateHandle | null = null;
  private disposed = false;
  private restarting = false;
  private releaseLock?: () => void;
  private deps: Dependencies;
  constructor(deps: Dependencies) { this.deps = deps; }
  snapshot = () => this.state;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private set(patch: Partial<UpdateState>) {
    if (this.disposed) return;
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }
  private async close(resource: UpdateHandle | null) { await resource?.close().catch(() => {}); }

  async check(background = false) {
    if (this.disposed || !["idle", "up-to-date"].includes(this.state.stage)) return;
    this.set({ stage: "checking", error: undefined });
    try {
      const resource = await this.deps.check();
      if (this.disposed) { await this.close(resource); return; }
      this.resource = resource;
      this.set({ stage: resource ? "available" : "up-to-date", version: resource?.version, notes: resource?.body });
    } catch (error) {
      this.set({ stage: "idle", error: background ? undefined : `Could not check for updates: ${String(error)}` });
    }
  }

  async download() {
    if (this.disposed || this.state.stage !== "available" || !this.resource) return;
    const resource = this.resource;
    this.set({ stage: "downloading", downloaded: 0, total: undefined, error: undefined });
    try {
      await resource.download(event => {
        if (event.event === "Started") this.set({ total: event.data.contentLength, downloaded: 0 });
        if (event.event === "Progress") this.set({ downloaded: this.state.downloaded + event.data.chunkLength });
      }, { timeout: 120_000 });
      this.set({ stage: "downloaded" });
    } catch (error) { this.set({ stage: "available", error: `Download failed: ${String(error)}` }); }
    finally { if (this.disposed) await this.close(resource); }
  }

  async install() {
    if (this.disposed || this.state.stage !== "downloaded" || !this.resource) return;
    const resource = this.resource;
    this.set({ stage: "preparing", error: undefined });
    try {
      this.releaseLock = await this.deps.prepare();
      if (this.disposed) { this.releaseLock(); return; }
      this.set({ stage: "installing" });
      await resource.install();
      this.resource = null;
      await this.close(resource);
      this.set({ stage: "restart-required" });
      await this.restart();
    } catch (error) {
      this.releaseLock?.();
      this.releaseLock = undefined;
      this.set({ stage: "downloaded", error: String(error) });
    } finally { if (this.disposed) await this.close(resource); }
  }

  async restart() {
    if (this.disposed || this.restarting || this.state.stage !== "restart-required") return;
    this.restarting = true;
    try { await this.deps.restart(); }
    catch (error) { this.set({ error: `Update installed. Restart the app to finish. ${String(error)}` }); }
    finally { this.restarting = false; }
  }

  dispose() {
    this.disposed = true;
    this.listeners.clear();
    if (!["checking", "downloading", "installing", "preparing"].includes(this.state.stage)) void this.close(this.resource);
    this.releaseLock?.();
  }
}
