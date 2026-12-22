"use client";
import { useEffect, useState } from "react";
import { EGGS, found } from "../../components/eggStore";

export default function Pantry() {
  const [have, setHave] = useState([]);
  const [status, setStatus] = useState("");
  useEffect(() => {
    const load = () => setHave(found());
    load();
    window.addEventListener("bb-egg", load);
    fetch("/api/eggs", { cache: "no-store" }).then((r) => setStatus(r.status === 401 ? "login" : r.ok ? "" : "offline")).catch(() => setStatus("offline"));
    return () => window.removeEventListener("bb-egg", load);
  }, []);
  return (
    <main className="wrap">
      <h1>The pantry</h1>
      <p>{have.length} of {Object.keys(EGGS).length} eggs found. Each egg you find unlocks a rank card background.</p>
      {status === "login" && <p><a href="/api/auth/login?next=/pantry">Log in with Discord</a> to save your finds and unlocks.</p>}
      {status === "offline" && <p>Couldn’t reach the bot. Your finds are kept in this browser.</p>}
      <ul>
        {Object.entries(EGGS).map(([id, [name, hint]]) => (
          <li key={id}>{have.includes(id) ? `✅ ${name}` : `❔ ${hint}`}</li>
        ))}
      </ul>
    </main>
  );
}
