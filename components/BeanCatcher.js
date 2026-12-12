"use client";
import { useEffect, useRef, useState } from "react";

// A tiny catch-the-bean game for the home page, like the real bot:
// beans pop up for a few seconds and you have to be quick enough to catch them.
const LIFE = 3800; // ms a bean stays
const EVERY = 2000; // ms between spawns
const MAX = 3; // beans on screen at once
const rand = (a, b) => a + Math.random() * (b - a);

export default function BeanCatcher() {
  const [beans, setBeans] = useState([]);
  const [pops, setPops] = useState([]);
  const [score, setScore] = useState(0);
  const nextId = useRef(0);

  useEffect(() => {
    const timers = new Set();
    const later = (fn, ms) => {
      const t = setTimeout(() => {
        timers.delete(t);
        fn();
      }, ms);
      timers.add(t);
    };
    const spawn = () => {
      if (document.hidden) return;
      const id = ++nextId.current;
      const bean = { id, x: rand(3, 92), y: rand(10, 88), r: rand(-40, 40), s: rand(26, 40), gold: Math.random() < 0.15 };
      setBeans((b) => (b.length >= MAX ? b : [...b, bean]));
      later(() => setBeans((b) => b.filter((x) => x.id !== id)), LIFE);
    };
    later(spawn, 800);
    const iv = setInterval(spawn, EVERY);
    return () => {
      clearInterval(iv);
      timers.forEach(clearTimeout);
    };
  }, []);

  const grab = (bean) => {
    const gain = bean.gold ? 5 : 1;
    setBeans((b) => b.filter((x) => x.id !== bean.id));
    setScore((s) => s + gain);
    setPops((p) => [...p, { id: bean.id, x: bean.x, y: bean.y, text: `+${gain}` }]);
    setTimeout(() => setPops((p) => p.filter((x) => x.id !== bean.id)), 700);
  };

  return (
    <div className="catch" role="group" aria-label="Bean catching game">
      {beans.map((b) => (
        <button
          key={b.id}
          type="button"
          className={`bn catch-bean${b.gold ? " gold" : ""}`}
          style={{ "--x": `${b.x}%`, "--y": `${b.y}%`, "--r": `${b.r}deg`, "--s": `${b.s}px`, "--life": `${LIFE}ms` }}
          aria-label={b.gold ? "Catch the golden bean" : "Catch the bean"}
          onClick={() => grab(b)}
        />
      ))}
      {pops.map((p) => (
        <span key={p.id} className="catch-pop" style={{ "--x": `${p.x}%`, "--y": `${p.y}%` }} aria-hidden="true">
          {p.text}
        </span>
      ))}
      <div className="catch-score" aria-live="polite">
        <span key={score} className="catch-num">🫘 {score}</span>
        <span className="catch-hint">
          {score === 0 ? "Psst, click a bean" : score >= 10 ? "Fast hands! Now do it on Discord." : "Beans caught"}
        </span>
      </div>
    </div>
  );
}
