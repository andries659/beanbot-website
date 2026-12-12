"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;
const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = (p) => 1 - Math.pow(1 - p, 3);

/**
 * A number that counts to its new value whenever it changes, and flashes green (up) or red (down).
 * The first time it appears it counts up from `from` (0 by default). Pass animateFirst={false} to skip that.
 */
export function LiveNumber({ value, ms = 700, from = 0, animateFirst = true }) {
  const [shown, setShown] = useState(value);
  const [flash, setFlash] = useState({ key: 0, dir: null });
  const current = useRef(value);
  const first = useRef(true);
  const raf = useRef(0);

  useIsoLayoutEffect(() => {
    const isFirst = first.current;
    first.current = false;
    const start = isFirst ? (animateFirst ? from : value) : current.current;
    if (start === value || reduced()) {
      current.current = value;
      setShown(value);
      if (!isFirst && !reduced() && start !== value) setFlash((f) => ({ key: f.key + 1, dir: value > start ? "up" : "down" }));
      return undefined;
    }
    if (!isFirst) setFlash((f) => ({ key: f.key + 1, dir: value > start ? "up" : "down" }));
    cancelAnimationFrame(raf.current);
    const t0 = performance.now();
    setShown(start);
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / ms);
      const v = Math.round(start + (value - start) * ease(p));
      current.current = v;
      setShown(v);
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [value, ms, from, animateFirst]);

  return (
    <span key={flash.key} className={`db-num${flash.dir ? ` ${flash.dir}` : ""}`}>
      {shown.toLocaleString("en-US")}
    </span>
  );
}

/** Wraps anything and flashes it briefly when `value` changes (rank, streak, quantity...). */
export function Flash({ value, children, className = "" }) {
  const prev = useRef(value);
  const [flash, setFlash] = useState({ key: 0, dir: null });

  useEffect(() => {
    if (prev.current === value) return;
    const dir = typeof value === "number" && typeof prev.current === "number" ? (value > prev.current ? "up" : "down") : "chg";
    prev.current = value;
    setFlash((f) => ({ key: f.key + 1, dir }));
  }, [value]);

  return (
    <span key={flash.key} className={`db-flash${flash.dir ? ` ${flash.dir}` : ""} ${className}`.trim()}>
      {children}
    </span>
  );
}

/** "Live" / "Reconnecting" pill */
export function LiveBadge({ status }) {
  return (
    <span className={`db-live ${status}`} role="status" title={status === "live" ? "Updating automatically" : "Can't reach the server, retrying"}>
      <i aria-hidden="true" />
      {status === "live" ? "Live" : "Reconnecting…"}
    </span>
  );
}
