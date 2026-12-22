"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function TabBar({ tabs }: { tabs: { href: string; label: string; icon: ReactNode; on: ReactNode }[] }) {
  const path = usePathname();
  return (
    <nav className="tabbar no-print md:static md:mx-6 md:flex md:gap-2 md:border-0 md:bg-transparent md:p-0">
      {tabs.map(({ href, label, icon, on }) => {
        const here = href === "/patient" ? path === href : path.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={here ? "page" : undefined}>
            <span>{here ? on : icon}</span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
