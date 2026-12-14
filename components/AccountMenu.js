"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

// "Log in" button, or your avatar once you're logged in. Fetches /api/auth/me so the other pages can stay static.
export default function AccountMenu() {
  const [state, setState] = useState({ loading: true, user: null });
  const path = usePathname() || "/";

  useEffect(() => {
    let alive = true;
    fetch("/api/auth/me", { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : { user: null }))
      .then((d) => alive && setState({ loading: false, user: d.user }))
      .catch(() => alive && setState({ loading: false, user: null }));
    return () => {
      alive = false;
    };
  }, []);

  if (state.loading) return <span className="acct acct-skel" aria-hidden="true" />;

  if (!state.user) {
    const next = path.startsWith("/dashboard") ? path : "/dashboard";
    return (
      <a className="acct acct-login" href={`/api/auth/login?next=${encodeURIComponent(next)}`}>
        Log in
      </a>
    );
  }

  return (
    <Link className="acct acct-user" href="/dashboard" title={state.user.name} aria-label={`Dashboard for ${state.user.name}`} aria-current={path.startsWith("/dashboard") ? "page" : undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={state.user.avatarUrl} alt="" width="26" height="26" />
      <span>{state.user.name}</span>
    </Link>
  );
}
