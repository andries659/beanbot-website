import Link from "next/link";

export default function AdminNav({ guildId, active }) {
  const base = `/dashboard/${guildId}/admin`;
  return (
    <nav className="panel-nav" aria-label="Admin sections">
      <Link href={base} aria-current={active === "settings" ? "page" : undefined}>Settings</Link>
      <Link href={`${base}/tickets`} aria-current={active === "tickets" ? "page" : undefined}>Tickets</Link>
    </nav>
  );
}
