"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { EGGS, claim, sync } from "./eggStore";
import "../app/bean.css";
import "./eggs.css";

const many = (n) => Array.from({ length: n }, (_, i) => i);

export default function Eggs() {
  const path = usePathname();
  const [mode, setMode] = useState(null); // night | vote
  const [toast, setToast] = useState("");
  const [sus, setSus] = useState(false);
  const [eyes, setEyes] = useState({ x: 50, y: 50 });
  const [lit, setLit] = useState(false);
  const dark = useRef(null);

  useEffect(() => { setMode(null); setSus(Math.random() < 0.25); }, [path]);

  useEffect(() => {
    sync();
    let flips = [], timer;
    const onEgg = (e) => {
      setToast(`Egg found: ${EGGS[e.detail][0]}`);
      clearTimeout(timer);
      timer = setTimeout(() => setToast(""), 3500);
    };
    const onKey = (e) => {
      if (e.key === "Escape") return setMode(null);
      if (e.target.closest?.("input,textarea,select")) return;
    };
    const themes = new MutationObserver(() => {
      const now = Date.now();
      flips = [...flips.filter((t) => now - t < 6000), now];
      if (flips.length >= 5) { flips = []; setEyes({ x: 10 + Math.random() * 78, y: 25 + Math.random() * 60 }); setLit(false); setMode("night"); }
    });
    themes.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    window.addEventListener("bb-egg", onEgg);
    window.addEventListener("keydown", onKey);
    return () => {
      themes.disconnect();
      clearTimeout(timer);
      window.removeEventListener("bb-egg", onEgg);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const torch = (e) => {
    dark.current.style.setProperty("--x", `${e.clientX}px`);
    dark.current.style.setProperty("--y", `${e.clientY}px`);
    const dx = e.clientX - (eyes.x / 100) * window.innerWidth;
    const dy = e.clientY - (eyes.y / 100) * window.innerHeight;
    setLit(Math.hypot(dx, dy) < 55);
  };
  const win = (egg) => { claim(egg); setMode(null); };

  return (
    <>
      {sus && !mode && <button type="button" className="egg-sus" aria-label="A suspicious bean" onClick={() => setMode("vote")}><i className="bn" style={{ "--b": "#3F7A55", fontSize: "2rem", rotate: "-15deg" }} /></button>}
      {mode && (
        <div ref={dark} className={`egg-layer ${mode}`} onPointerMove={mode === "night" ? torch : undefined} onPointerDown={mode === "night" ? torch : undefined}>
          {mode === "night" && <button type="button" className={`egg-eyes${lit ? " lit" : ""}`} style={{ left: `${eyes.x}%`, top: `${eyes.y}%` }} tabIndex={lit ? 0 : -1} onClick={() => lit && win("night")} aria-label="Glowing eyes"><b /><b /></button>}
          {mode === "vote" && (
            <div className="egg-box" role="dialog" aria-label="Emergency meeting">
              <h2>Emergency meeting!</h2>
              <p>Red was near the grinder. Blue was watering plants. Green says coffee is “just bean soup”. Who’s the impostor?</p>
              {["Red", "Blue", "Green"].map((c) => (
                <button type="button" className="btn" key={c} onClick={() => (c === "Green" ? win("impostor") : (setToast(`${c} was not the impostor.`), setMode(null), setTimeout(() => setToast(""), 3000)))}>{c}</button>
              ))}
            </div>
          )}
          <button type="button" className="egg-close" onClick={() => setMode(null)}>Close</button>
        </div>
      )}
      {toast && <p className="egg-toast" role="status">{toast}</p>}
    </>
  );
}
