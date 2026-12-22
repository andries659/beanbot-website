export const EGGS = {
  night: ["Night shift", "Can’t decide between light and dark?"],
  impostor: ["The impostor", "One bean isn’t like the others."],
  brew: ["Perfect brew", "Get lost, then make a coffee."],
};
const KEY = "bb-eggs";
export function found() {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]").filter((e) => e in EGGS); } catch { return []; }
}
const save = (egg) => fetch("/api/eggs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ egg }) }).catch(() => {});
export function claim(egg) {
  const have = found();
  if (!have.includes(egg)) {
    try { localStorage.setItem(KEY, JSON.stringify([...have, egg])); } catch {}
    window.dispatchEvent(new CustomEvent("bb-egg", { detail: egg }));
  }
  save(egg);
}
export const sync = () => found().forEach(save);
