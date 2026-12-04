export function startUpdateSchedule(check: () => Promise<void>, timers = {
  setTimeout: (callback: () => void, delay: number) => globalThis.setTimeout(callback, delay),
  clearTimeout: (id: ReturnType<typeof setTimeout>) => globalThis.clearTimeout(id),
  random: Math.random,
}) {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout>;
  async function run() {
    try { await check(); } catch { /* Background failures retry at the next interval. */ }
    finally {
      if (!stopped) timer = timers.setTimeout(() => void run(), 3 * 60 * 60 * 1000 + Math.floor(timers.random() * 10_000));
    }
  }
  timer = timers.setTimeout(() => void run(), 5000);
  return () => { stopped = true; timers.clearTimeout(timer); };
}
