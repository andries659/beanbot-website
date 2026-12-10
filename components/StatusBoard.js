"use client";
import { site } from "../content/site";
import { useStatus } from "./useStatus";

const COPY = {
  up: "All systems go",
  warn: "Some issues",
  down: "Bot offline",
  unknown: "Checking in…",
};

function overall(bot, discord) {
  if (bot.state === "down") return "down";
  if (bot.state === "warn" || discord.state === "warn" || discord.state === "down") return "warn";
  if (bot.state === "up") return "up";
  return "unknown";
}

function sub(state, discord) {
  if (state === "up") return discord.state === "up" ? "The bot and Discord are both running normally." : "The bot is running normally.";
  if (state === "warn") return "Something's not quite right. The bot may be slow or acting up.";
  if (state === "down") return "The bot isn't reporting in right now.";
  return "Asking around for the latest status.";
}

function Pulse({ state }) {
  const d = state === "down" ? "M0 30 H300" : "M0 30 H70 L80 30 L90 8 L102 52 L112 30 H170 L180 30 L190 4 L204 56 L214 30 H300";
  return (
    <svg className="st-ecg" viewBox="0 0 300 60" preserveAspectRatio="none" aria-hidden="true">
      <path className="track" d={d} pathLength="1" />
      {state !== "down" && state !== "unknown" && <path className="blip" d={d} pathLength="1" />}
    </svg>
  );
}

function Card({ icon, name, note, status }) {
  return (
    <div className="st-card">
      <span className="st-icon" aria-hidden="true">{icon}</span>
      <div className="st-info">
        <strong>{name}</strong>
        <div className="note">{note}</div>
      </div>
      <span className={`st-pill ${status.state}`}>
        <span className={`dot ${status.state}`} aria-hidden="true" />
        {status.text}
      </span>
    </div>
  );
}

export default function StatusBoard() {
  const { bot, discord, at } = useStatus();
  const state = overall(bot, discord);
  return (
    <>
      <section className={`st-hero ${state}`} aria-live="polite">
        <div>
          <h2><span className={`dot ${state}`} aria-hidden="true" /> {COPY[state]}</h2>
          <p>{sub(state, discord)}</p>
        </div>
        <Pulse state={state} />
      </section>

      <div className="st-cards">
        <Card icon="🫘" name={site.name} note="The bot itself. It reports in every minute." status={bot} />
        <Card icon="💬" name="Discord" note="If Discord is having problems, the bot can be affected too." status={discord} />
        {site.hostStatusPageUrl && (
          <div className="st-card">
            <span className="st-icon" aria-hidden="true">🖥️</span>
            <div className="st-info">
              <strong>Hosting</strong>
              <div className="note">Where the bot runs.</div>
            </div>
            <a className="st-link" href={site.hostStatusPageUrl}>Check host status</a>
          </div>
        )}
      </div>

      <p className="note st-foot">
        Updates every minute.
        {at && <> Last checked {new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}.</>}
        {site.botStatusPageUrl && <> <a href={site.botStatusPageUrl}>Full uptime history</a>.</>}
      </p>
    </>
  );
}
