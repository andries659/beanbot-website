"use client";
import { useRef, useState } from "react";
import { claim } from "./eggStore";
import "../app/bean.css";
import "./brew.css";

const NEED = 3;

// A box made of 5 faces; w/h/d in px, x/y/z place it in the machine.
function Box({ w, h, d, x, y, z = 0, color = "var(--pod)", boxRef, front, className = "" }) {
  const f = (cls, style, kids) => <div className={`f ${cls}`} style={style}>{kids}</div>;
  return (
    <div ref={boxRef} className={`b3 ${className}`} style={{ width: w, height: h, left: x, top: y, "--c": color, transform: `translateZ(${z}px)` }}>
      {f("front", { transform: `translateZ(${d / 2}px)` }, front)}
      {f("back", { transform: `translateZ(${-d / 2}px) rotateY(180deg)` })}
      {f("side", { width: d, left: (w - d) / 2, transform: `rotateY(-90deg) translateZ(${w / 2}px)` })}
      {f("side", { width: d, left: (w - d) / 2, transform: `rotateY(90deg) translateZ(${w / 2}px)` })}
      {f("top", { height: d, top: (h - d) / 2, transform: `rotateX(90deg) translateZ(${h / 2}px)` })}
    </div>
  );
}


function DragBean({ onDrop, hopper }) {
  const [pos, setPos] = useState(null);
  const start = useRef(null);
  const down = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { x: e.clientX, y: e.clientY };
    setPos({ x: 0, y: 0 });
  };
  const move = (e) => start.current && setPos({ x: e.clientX - start.current.x, y: e.clientY - start.current.y });
  const up = (e) => {
    if (!start.current) return;
    const moved = Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 6;
    const r = hopper.current.getBoundingClientRect();
    const inside = e.clientX > r.left - 10 && e.clientX < r.right + 10 && e.clientY > r.top - 10 && e.clientY < r.bottom + 10;
    start.current = null;
    setPos(null);
    if (inside || !moved) onDrop();
  };
  return (
    <button type="button" className="brew-bean" aria-label="Drop a bean in the hopper" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { start.current = null; setPos(null); }}
      style={pos ? { translate: `${pos.x}px ${pos.y}px`, zIndex: 5, scale: "1.2" } : undefined}>
      <i className="bn" />
    </button>
  );
}

export default function BrewGame() {
  const [step, setStep] = useState("beans"); // beans -> grind -> brew -> done
  const [loaded, setLoaded] = useState(0);
  const [tray, setTray] = useState(5);
  const [fill, setFill] = useState(0);
  const [pouring, setPouring] = useState(false);
  const [msg, setMsg] = useState(`Drag ${NEED} beans into the hopper.`);
  const hopper = useRef(null);
  const timer = useRef(null);
  const level = useRef(0);

  const drop = () => {
    if (step !== "beans" || tray === 0) return;
    setTray((t) => t - 1);
    const n = loaded + 1;
    setLoaded(n);
    if (n >= NEED) setMsg("Enough! Now grind them.");
    else setMsg(`${NEED - n} more to go.`);
  };
  const grind = () => {
    setStep("grinding");
    setMsg("Grinding...");
    setTimeout(() => { setStep("brew"); setMsg("Hold the brew button. Let go when the cup is nearly full."); }, 1800);
  };
  const start = () => {
    if (step !== "brew" || timer.current) return;
    level.current = 0;
    setFill(0);
    setPouring(true);
    timer.current = setInterval(() => {
      level.current = Math.min(100, level.current + 1.6);
      setFill(level.current);
      if (level.current >= 100) stop();
    }, 40);
  };
  function stop() {
    if (!timer.current) return;
    clearInterval(timer.current);
    timer.current = null;
    setPouring(false);
    const v = level.current;
    if (v >= 85 && v <= 95) {
      claim("brew");
      setStep("done");
      setMsg("A perfect cup. The beans are proud.");
    } else {
      setMsg(v > 95 ? "It overflowed! Pour it out and try again." : "Not enough coffee. Pour it out and try again.");
      setTimeout(() => setFill(0), 1200);
    }
  }
  const again = () => { setStep("beans"); setLoaded(0); setTray(5); setFill(0); setMsg(`Drag ${NEED} beans into the hopper.`); };

  const surface = 272 - 0.76 * fill;

  return (
    <div className="brew">
      <p className="brew-msg" role="status">{msg}</p>
      <div className="brew-stage">
        <div className={`brew-machine${step === "grinding" ? " shake" : ""}`}>
          <Box w={240} h={18} d={140} x={0} y={272} color="#2c4a38" />
          <Box w={200} h={200} d={50} x={20} y={62} z={-45} color="var(--pod)" />
          <Box w={200} h={92} d={110} x={20} y={62} color="var(--pod)"
            front={<><i className="brew-dial" /><i className="brew-slot" /></>} />
          <Box w={30} h={14} d={30} x={105} y={154} z={12} color="#d9e2d6" />
          <Box w={100} h={50} d={70} x={70} y={12} color="#e9f0e6" boxRef={hopper} className="hop"
            front={<div className="brew-beans">{Array.from({ length: loaded }, (_, i) => <i key={i} className="bn" style={{ rotate: `${i * 70}deg` }} />)}</div>} />
          <div className={`brew-stream${pouring ? " on" : ""}`} style={{ height: pouring ? Math.max(0, surface - 168) : 0 }} />
          <div className="brew-cup" role="img" aria-label={`Coffee cup, ${Math.round(fill)}% full`}>
            <div className="brew-in"><div className="brew-coffee" style={{ height: `${fill}%` }} /></div>
            <span className="brew-rim" />
            {fill > 0 && <span className="brew-top" style={{ bottom: `calc(${fill}% - 8px)` }} />}
            <span className="brew-handle" />
            <span className="brew-mark" />
            {step === "done" && <span className="brew-steam" aria-hidden="true">~ ~ ~</span>}
          </div>
        </div>
      </div>
      {step === "beans" && (
        <>
          <div className="brew-tray">{Array.from({ length: tray }, (_, i) => <DragBean key={i} hopper={hopper} onDrop={drop} />)}</div>
          <button type="button" className="btn" disabled={loaded < NEED} onClick={grind}>Grind</button>
        </>
      )}
      {step === "brew" && (
        <button type="button" className="btn gold" onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
          onKeyDown={(e) => e.key === " " && !e.repeat && start()} onKeyUp={(e) => e.key === " " && stop()}
          onContextMenu={(e) => e.preventDefault()} style={{ touchAction: "none", userSelect: "none" }}>Hold to brew</button>
      )}
      {step === "done" && <button type="button" className="btn" onClick={again}>Brew another</button>}
    </div>
  );
}
