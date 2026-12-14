"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export const clean = (p) => (p || "/").replace(/\/+$/, "") || "/";
export const isHere = (path, href) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

export function BrandLink({ name }) {
  const here = isHere(clean(usePathname()), "/");
  return (
    <Link href="/" className="brand" aria-current={here ? "page" : undefined}>
      {name}
    </Link>
  );
}
