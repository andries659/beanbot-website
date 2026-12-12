"use client";
import { useEffect, useRef, useState } from "react";

const LABELS = { daily: "Daily", weekly: "Weekly", work: "Work", beg: "Beg", steal: "Steal", rob: "Bank rob", gamble: "Gamble" };
const ICONS = { daily: "🌅", weekly: "📅", work: "🔨", beg: "🙏", steal: "🥷", rob: "🏦", gamble: "🎲" };

function left(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h >= 1) return `${h}h ${String(m).padStart(2, "0")}m`;
  if (m >= 1) return `${m}m ${String(s % 60).padStart(2, "0")}s`;
  return `${s}s`;
}

// Live countdowns. `serverNow` (ms) comes from the server, so the first render matches on server and browser,
// and every refresh re-syncs the clock.
export default function Cooldowns({ cooldowns, serverNow }) {
  const [, tick] = useState(0);
  const base = useRef({ server: serverNow, perf: null });

  if (base.current.server !== serverNow) base.current = { server: serverNow, perf: typeof performance !== "undefined" ? performance.now() : null };

  useEffect(() => {
    if (base.current.perf === null) base.current.perf = performance.now();
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const now = base.current.server + (base.current.perf === null ? 0 : performance.now() - base.current.perf);
  return (
    <ul className="db-cds">
      {Object.keys(LABELS).map((k, i) => {
        const end = cooldowns?.[k];
        const ms = end ? end * 1000 - now : 0;
        const ready = !end || ms <= 0;
        return (
          <li key={k} className={ready ? "ready" : "wait"} style={{ "--i": i }}>
            <span className="db-cd-ic" aria-hidden="true">{ICONS[k]}</span>
            <span className="db-cd-name">{LABELS[k]}</span>
            <strong className="db-cd-time">{ready ? "Ready" : left(ms)}</strong>
          </li>
        );
      })}
    </ul>
  );
}
