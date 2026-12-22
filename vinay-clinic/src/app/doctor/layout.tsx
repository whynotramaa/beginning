import type { ReactNode } from "react";
import { Menu as MenuIcon } from "runeicons-react";
import { withActor } from "@/lib/db";
import { today } from "@/lib/format";
import { requireStaff } from "@/lib/session";
import { Brand } from "@/ui/brand";
import { Menu } from "@/ui/interactive";
import { ThemeSwitch } from "@/ui/preferences";
import { SignOut } from "@/ui/sign-out";
import { DoctorNav } from "./nav";

export default async function DoctorLayout({ children }: { children: ReactNode }) {
  const { actor, features } = await requireStaff();
  const [counts] = await withActor(
    actor,
    (q) => q<{ waiting: number; unread: number; notices: number }>`select
    (select count(*) from queue_entries where day = ${today()} and status = 'WAITING')::int waiting,
    (select count(*) from messages where not from_doctor and read_at is null)::int unread,
    (select count(*) from notifications where user_id = ${actor.userId} and read_at is null)::int notices`,
  );
  const nav = (
    <>
      <DoctorNav features={features} {...counts!} />
      <div className="mt-3 flex items-center border-t border-line pt-3">
        <SignOut label="Sign out" />
        <ThemeSwitch />
      </div>
    </>
  );
  return (
    <div className="lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="no-print sticky top-0 hidden h-dvh overflow-y-auto border-r border-line bg-s1 p-3 lg:block">
        <div className="px-[11px] pb-5 pt-2">
          <Brand href="/doctor" />
        </div>
        {nav}
      </aside>
      <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-line bg-canvas/95 px-4 py-2 backdrop-blur-md lg:hidden">
        <Brand href="/doctor" />
        <Menu
          label={
            <span role="button" className="btn bleed-end" data-variant="ghost" data-icon aria-label="Menu">
              <MenuIcon size={20} />
            </span>
          }
        >
          <div className="max-h-[80dvh] w-72 overflow-y-auto">{nav}</div>
        </Menu>
      </header>
      <main className="mx-auto w-full min-w-0 max-w-6xl p-4 pb-16 sm:p-8">{children}</main>
    </div>
  );
}
