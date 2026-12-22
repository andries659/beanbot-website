// Helpers for the admin settings form. Shared by the browser (live validation) and the mock bot API.
// The bot repeats every check on its side, so these only exist to give admins fast, friendly feedback.

const isNum = (v) => typeof v === "number" && Number.isFinite(v);

/** A comparable form of a value, so 0.1 equals "0.1" and channel order doesn't matter. */
export function normalize(spec, v) {
  if (spec.kind === "channel" || spec.kind === "role") return v === null || v === undefined || v === "" ? null : String(v);
  if (["channels", "roles", "tags"].includes(spec.kind)) return [...(v ?? [])].map(String).sort();
  if (isNum(v)) return Math.round(v * 1e6) / 1e6;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Math.round(Number(v) * 1e6) / 1e6;
  return v;
}

export const same = (spec, a, b) => JSON.stringify(normalize(spec, a)) === JSON.stringify(normalize(spec, b));

const label = (spec) => (spec.unit && spec.unit !== "x" ? ` ${spec.unit}` : "");

/** Returns a message for the admin, or null when the value is fine. ctx = { channels, roles } from the bot. */
export function validateDraft(spec, v, ctx = {}) {
  const k = spec.kind;
  if (k === "int" || k === "float" || k === "chance") {
    if (v === "" || v === null || v === undefined || !isNum(Number(v))) return "Enter a number.";
    const n = Number(v);
    if (k === "int" && !Number.isInteger(n)) return "Must be a whole number.";
    if (spec.min !== undefined && n < spec.min) return `Must be at least ${k === "chance" ? spec.min * 100 : spec.min}${k === "chance" ? "%" : label(spec)}.`;
    if (spec.max !== undefined && n > spec.max) return `Must be at most ${k === "chance" ? spec.max * 100 : spec.max}${k === "chance" ? "%" : label(spec)}.`;
    return null;
  }
  if (k === "channel" || k === "channels") {
    const ids = k === "channel" ? (v ? [v] : []) : v ?? [];
    for (const id of ids) {
      const ch = (ctx.channels ?? []).find((c) => c.id === String(id));
      if (ch && !(spec.channelTypes ?? []).includes(ch.type)) return `#${ch.name} is the wrong kind of channel for this setting.`;
    }
    return null;
  }
  return null;
}

export function formatValue(spec, v, ctx = {}) {
  const k = spec.kind;
  if (k === "chance") return `${Math.round(Number(v) * 10000) / 100}%`;
  if (k === "int" || k === "float") return spec.unit === "x" ? `${v}x` : `${v}${label(spec)}`;
  if (k === "channel") {
    if (!v) return "none";
    const ch = (ctx.channels ?? []).find((c) => c.id === String(v));
    return ch ? `#${ch.name}` : "unknown channel";
  }
  if (k === "channels") {
    if (!v || v.length === 0) return "none";
    const names = v.map((id) => ((ctx.channels ?? []).find((c) => c.id === String(id)) ? `#${(ctx.channels ?? []).find((c) => c.id === String(id)).name}` : "unknown"));
    return names.slice(0, 4).join(", ") + (names.length > 4 ? ` and ${names.length - 4} more` : "");
  }
  if (k === "role") {
    if (!v) return "none";
    const r = (ctx.roles ?? []).find((x) => x.id === String(v));
    return r ? `@${r.name}` : "unknown role";
  }
  if (k === "roles" || k === "tags") {
    if (!v || v.length === 0) return "none";
    return v.map((id) => {
      const x = (ctx[k] ?? []).find((o) => o.id === String(id));
      return x ? (k === "roles" ? `@${x.name}` : x.name) : "unknown";
    }).join(", ");
  }
  return String(v);
}
