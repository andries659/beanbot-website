// Spiky "NEW!" starburst badge.
// Usage: <NewBadge />
// Add `new: true` to a feature group or item in content/features.js to show it.

const SPIKES = 16;
const OUTER = 48;
const INNER = 38;

const POINTS = Array.from({ length: SPIKES * 2 }, (_, i) => {
  const r = i % 2 === 0 ? OUTER : INNER;
  const a = (Math.PI * i) / SPIKES - Math.PI / 2;
  return `${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`;
}).join(" ");

export default function NewBadge() {
  return (
    <svg
      className="new-badge"
      viewBox="0 0 100 100"
      role="img"
      aria-label="New"
      width="44"
      height="44"
    >
      <polygon points={POINTS} fill="#E0A526" strokeWidth="3" strokeLinejoin="round" style={{ stroke: "var(--edge)" }} />
      <text
        x="50"
        y="51"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="24"
        fontWeight="800"
        fill="#1C2B22"
        transform="rotate(-12 50 50)"
        style={{ fontFamily: "var(--font-head), system-ui, sans-serif" }}
      >
        NEW!
      </text>
    </svg>
  );
}
