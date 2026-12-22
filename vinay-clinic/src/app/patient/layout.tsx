import type { ReactNode } from "react";
import {
  Calendar,
  CircleUser,
  FileText,
  Folder,
  Gift,
  Clock,
  Hand,
  House,
  Inbox,
  Menu as MenuIcon,
  MessageCircle,
  Receipt,
  Users,
} from "runeicons-react";
import { withActor } from "@/lib/db";
import { i18n } from "@/lib/i18n";
import { requirePatient } from "@/lib/session";
import { Brand } from "@/ui/brand";
import { Avatar } from "@/ui/core";
import { Menu, NavLink } from "@/ui/interactive";
import { PatientSwitch } from "@/ui/patient-switch";
import { LanguageSwitch, ThemeSwitch } from "@/ui/preferences";
import { SignOut } from "@/ui/sign-out";
import { TabBar } from "./tab-bar";

export default async function PatientLayout({ children }: { children: ReactNode }) {
  const [{ t }, { actor, people, active, features }] = await Promise.all([i18n(), requirePatient()]);
  const [unread] = await withActor(
    actor,
    (q) =>
      q<{ n: number }>`select count(*)::int n from notifications where user_id = ${actor.userId} and read_at is null`,
  );
  const m = t.patient.menu;
  const tabs = [
    { href: "/patient", label: t.patient.tabs.home, icon: <House size={18} /> },
    {
      href: "/patient/records",
      label: t.patient.tabs.records,
      icon: <FileText size={18} />,
    },
    { href: "/patient/book", label: t.patient.tabs.book, icon: <Calendar size={18} /> },
    {
      href: "/patient/ask",
      label: t.patient.tabs.ask,
      icon: <MessageCircle size={18} />,
    },
  ];
  const more = [
    ["/patient/appointments", m.appointments, <Clock key="i" size={18} />],
    ["/patient/family", m.family, <Users key="i" size={18} />],
    ["/patient/billing", m.billing, <Receipt key="i" size={18} />],
    features.panchakarma && ["/patient/therapy", m.therapy, <Hand key="i" size={18} />],
    features.memberships && ["/patient/packages", m.packages, <Gift key="i" size={18} />],
    features.documents && ["/patient/documents", m.documents, <Folder key="i" size={18} />],
    ["/patient/account", m.account, <CircleUser key="i" size={18} />],
  ].filter(Boolean) as [string, string, ReactNode][];
  return (
    <div className="mx-auto max-w-5xl pb-28 md:pb-12">
      <header className="no-print flex items-center gap-2 px-4 py-3 sm:px-6">
        <div className="mr-auto hidden md:block">
          <Brand href="/patient" />
        </div>
        <div className="flex min-w-0 items-center gap-2 max-md:mr-auto">
          <Avatar seed={active.id} />
          <PatientSwitch people={people} active={active.id} label={t.patient.switch} />
        </div>
        <NavLink
          href="/patient/notifications"
          className="btn"
          data-variant="ghost"
          data-icon
          aria-label={`${t.patient.notifications}${unread!.n ? ` (${unread!.n})` : ""}`}
        >
          <span className="relative">
            <Inbox size={18} />
            {unread!.n > 0 && (
              <span className="absolute -right-1 -top-1 size-2.5 rounded-full border-2 border-canvas bg-live" />
            )}
          </span>
        </NavLink>
        <Menu
          label={
            <span role="button" className="btn bleed-end" data-variant="ghost" data-icon aria-label={t.patient.more}>
              <MenuIcon size={18} />
            </span>
          }
        >
          <div className="grid w-60 gap-1">
            {more.map(([href, label, icon]) => (
              <NavLink key={href} href={href} className="nav-item">
                <span>{icon}</span>
                {label}
              </NavLink>
            ))}
            <SignOut label={m.logout} />
            <div className="flex items-center justify-between border-t border-line p-2">
              <LanguageSwitch />
              <ThemeSwitch />
            </div>
          </div>
        </Menu>
      </header>
      <TabBar tabs={tabs} />
      <main className="px-4 py-4 sm:px-6">{children}</main>
    </div>
  );
}
