"use client";
import { useEffect, useRef, useState } from "react";

const KEY = "bb-theme";

// Light/dark switch. The theme itself is applied by a tiny script in <head> (see layout.js) so there's no flash;
// this button just flips it, remembers the choice, and plays a circular reveal where the browser supports it.
export default function ThemeToggle() {
  const [theme, setTheme] = useState(null);
  const btn = useRef(null);

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme || "light");
    // Until you pick a theme yourself, follow the device's setting live.
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      try {
        if (localStorage.getItem(KEY)) return;
      } catch {
        /* storage blocked: keep following the device */
      }
      const t = mq.matches ? "dark" : "light";
      document.documentElement.dataset.theme = t;
      setTheme(t);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const apply = (next) => {
    document.documentElement.dataset.theme = next;
    setTheme(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* private mode etc: just don't remember it */
    }
  };

  const toggle = () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !document.startViewTransition || !btn.current) return apply(next);

    const r = btn.current.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const t = document.startViewTransition(() => apply(next));
    t.ready
      .then(() =>
        document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 550, easing: "cubic-bezier(.4,0,.2,1)", pseudoElement: "::view-transition-new(root)" }
        )
      )
      .catch(() => {});
  };

  return (
    <button
      ref={btn}
      type="button"
      className="theme-toggle"
      onClick={toggle}
      aria-label="Dark mode"
      aria-pressed={theme === null ? undefined : theme === "dark"}
      title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
    >
      <span className="tt-sun" aria-hidden="true">☀️</span>
      <span className="tt-moon" aria-hidden="true">🌙</span>
    </button>
  );
}
