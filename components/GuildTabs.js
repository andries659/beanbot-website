import Link from "next/link";

/** "My stats" / "Admin" switch at the top of a server's pages. Only shown to owners and Administrators. */
export default function GuildTabs({ guildId, active, isAdmin }) {
  if (!isAdmin) return null;
  return (
    <nav className="db-subnav" aria-label="Server sections">
      <Link href={`/dashboard/${guildId}`} aria-current={active === "stats" ? "page" : undefined}>🫘 My stats</Link>
      <Link href={`/dashboard/${guildId}/admin`} aria-current={active === "admin" ? "page" : undefined}>🛠️ Admin</Link>
    </nav>
  );
}
