/** Work and drafts outlive routed components so an updater cannot lose them. */
export class AppLifecycle {
  private active = new Map<symbol, string>();
  private drafts = new Map<string, { value: string; save: (value: string) => Promise<void>; pending?: Promise<void> }>();
  private writes = new Set<Promise<unknown>>();
  private phase: "idle" | "preparing" | "locked" = "idle";

  assertEditable() {
    if (this.phase !== "idle") throw new Error("The app is preparing an update. Try again after it finishes.");
  }

  begin(label: string) {
    this.assertEditable();
    const id = Symbol(label);
    this.active.set(id, label);
    return () => { this.active.delete(id); };
  }

  async work<T>(label: string, operation: () => Promise<T>): Promise<T> {
    const finish = this.begin(label);
    try { return await operation(); } finally { finish(); }
  }

  async write<T>(operation: () => Promise<T>): Promise<T> {
    if (this.phase === "locked") throw new Error("Restart Resume Tailor to finish updating before making changes.");
    const pending = Promise.resolve().then(operation);
    this.writes.add(pending);
    try { return await pending; } finally { this.writes.delete(pending); }
  }

  draft(key: string) { return this.drafts.get(key)?.value; }

  stage(key: string, value: string, save: (value: string) => Promise<void>) {
    this.assertEditable();
    const previous = this.drafts.get(key);
    if (previous) { previous.value = value; previous.save = save; }
    else this.drafts.set(key, { value, save });
  }

  async flush(key: string): Promise<void> {
    const draft = this.drafts.get(key);
    if (!draft) return;
    if (draft.pending) {
      await draft.pending;
      return this.flush(key);
    }
    const value = draft.value;
    const pending = Promise.resolve().then(() => draft.save(value));
    draft.pending = pending;
    try {
      await pending;
      if (draft.value === value && this.drafts.get(key) === draft) this.drafts.delete(key);
    } finally { draft.pending = undefined; }
    if (this.drafts.has(key)) await this.flush(key);
  }

  /** Lock synchronously before awaiting saves. New work cannot slip into the idle check. */
  async prepare(): Promise<() => void> {
    this.assertEditable();
    if (this.active.size) throw new Error(`Finish or stop active work before installing: ${[...new Set(this.active.values())].join(", ")}.`);
    this.phase = "preparing";
    try {
      await Promise.all([...this.drafts.keys()].map(key => this.flush(key)));
      while (this.writes.size) await Promise.all([...this.writes]);
      this.phase = "locked";
      return () => { this.phase = "idle"; };
    } catch (error) {
      this.phase = "idle";
      throw new Error(`Could not save your work. The update was not installed. ${String(error)}`);
    }
  }
}

export const appLifecycle = new AppLifecycle();
