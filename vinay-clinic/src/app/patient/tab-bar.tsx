"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function TabBar({ tabs }: { tabs: { href: string; label: string; icon: ReactNode }[] }) {
  const path = usePathname();
  return (
    <nav className="tabbar no-print md:mx-6">
      {tabs.map(({ href, label, icon }) => {
        const here = href === "/patient" ? path === href : path.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={here ? "page" : undefined}>
            <span>{icon}</span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
