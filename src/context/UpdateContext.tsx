import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { check } from "@tauri-apps/plugin-updater";
import { appLifecycle } from "@/lib/app-lifecycle";
import { UpdateController, type UpdateState } from "@/lib/updates/controller";
import { startUpdateSchedule } from "@/lib/updates/schedule";

const enabled = import.meta.env.PROD && isTauri();
const UpdateContext = createContext<{
  controller: UpdateController | null; state: UpdateState; enabled: boolean; version: string; canInstall: boolean;
} | null>(null);
const idle: UpdateState = { stage: "idle", downloaded: 0 };
const emptySubscribe = () => () => {};

export function UpdateProvider({ children }: { children: ReactNode }) {
  const [controller, setController] = useState<UpdateController | null>(null);
  const [version, setVersion] = useState("");
  const [canInstall, setCanInstall] = useState(false);
  const state = useSyncExternalStore(controller?.subscribe ?? emptySubscribe, controller?.snapshot ?? (() => idle));
  useEffect(() => {
    let live = true;
    if (isTauri()) {
      void getVersion().then(value => { if (live) setVersion(value); }).catch(() => {});
      void invoke<boolean>("supports_self_update").then(value => { if (live) setCanInstall(value); }).catch(() => {});
    }
    if (!enabled) return () => { live = false; };
    const instance = new UpdateController({
      check: () => check({ timeout: 30_000 }),
      prepare: () => appLifecycle.prepare(),
      restart: () => invoke("restart_app"),
    });
    setController(instance);
    const stop = startUpdateSchedule(() => instance.check(true));
    return () => { live = false; stop(); instance.dispose(); };
  }, []);
  const locked = ["preparing", "installing", "restart-required"].includes(state.stage);
  return <UpdateContext.Provider value={{ controller, state, enabled, version, canInstall }}>
    <div inert={locked || undefined}>{children}</div>
    {locked && <div role="dialog" aria-modal="true" aria-label="Updating Resume Tailor" className="fixed inset-0 z-[100] flex items-center justify-center bg-background/95 p-8">
      <div className="max-w-md space-y-4"><p role="status">{state.stage === "preparing" ? "Saving your work…" : state.stage === "installing" ? "Installing update…" : "Update installed. Restart Resume Tailor to finish."}</p>
      {state.error && <p role="alert">{state.error}</p>}
      {state.stage === "restart-required" && <button className="underline" onClick={() => void controller?.restart()}>Restart Resume Tailor</button>}</div>
    </div>}
  </UpdateContext.Provider>;
}
export function useUpdates() {
  const context = useContext(UpdateContext);
  if (!context) throw new Error("UpdateProvider is missing");
  return context;
}
