"use client";
import { useEffect, useRef, useState } from "react";

export const LIVE_MS = Math.max(2000, Number(process.env.NEXT_PUBLIC_LIVE_INTERVAL_MS) || 4000);

/**
 * Calls `task` every `ms` while the tab is visible. Pauses when the tab is hidden, refreshes as soon as it comes back,
 * and backs off (up to 30s) while the server can't be reached.
 * Returns { status: "live" | "offline", refresh }.
 */
export function usePolling(task, ms = LIVE_MS) {
  const [status, setStatus] = useState("live");
  const taskRef = useRef(task);
  const runRef = useRef(() => {});
  taskRef.current = task;

  useEffect(() => {
    let timer;
    let stopped = false;
    let fails = 0;
    let busy = false;

    const schedule = (delay) => {
      clearTimeout(timer);
      if (!stopped) timer = setTimeout(run, delay);
    };

    async function run() {
      if (stopped || busy) return;
      if (document.hidden) return schedule(ms);
      busy = true;
      try {
        await taskRef.current();
        fails = 0;
        setStatus("live");
      } catch {
        fails += 1;
        setStatus("offline");
      }
      busy = false;
      schedule(fails ? Math.min(30_000, ms * 2 ** Math.min(fails, 4)) : ms);
    }

    runRef.current = () => {
      clearTimeout(timer);
      return run();
    };
    const onVisible = () => {
      if (!document.hidden) runRef.current();
    };

    document.addEventListener("visibilitychange", onVisible);
    schedule(ms);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [ms]);

  return { status, refresh: () => runRef.current() };
}
