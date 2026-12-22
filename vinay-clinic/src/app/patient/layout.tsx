import type { ReactNode } from "react";
import {
  Calendar,
  CalendarFill,
  CircleUser,
  FileText,
  FileTextFill,
  Folder,
  Gift,
  Heart,
  House,
  HouseFill,
  Inbox,
  Menu as MenuIcon,
  MessageCircle,
  MessageCircleFill,
  Receipt,
  Users,
} from "runeicons-react";
import { withActor } from "@/lib/db";
import { i18n } from "@/lib/i18n";
import { requirePatient } from "@/lib/session";
import { TherapyIcon } from "@/ui/art";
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
    { href: "/patient", label: t.patient.tabs.home, icon: <House size={22} />, on: <HouseFill size={22} /> },
    {
      href: "/patient/records",
      label: t.patient.tabs.records,
      icon: <FileText size={22} />,
      on: <FileTextFill size={22} />,
    },
    { href: "/patient/book", label: t.patient.tabs.book, icon: <Calendar size={22} />, on: <CalendarFill size={22} /> },
    {
      href: "/patient/ask",
      label: t.patient.tabs.ask,
      icon: <MessageCircle size={22} />,
      on: <MessageCircleFill size={22} />,
    },
  ];
  const more = [
    ["/patient/appointments", m.appointments, <Heart key="i" size={20} />],
    ["/patient/family", m.family, <Users key="i" size={20} />],
    ["/patient/billing", m.billing, <Receipt key="i" size={20} />],
    features.panchakarma && ["/patient/therapy", m.therapy, <TherapyIcon key="i" />],
    features.memberships && ["/patient/packages", m.packages, <Gift key="i" size={20} />],
    features.documents && ["/patient/documents", m.documents, <Folder key="i" size={20} />],
    ["/patient/account", m.account, <CircleUser key="i" size={20} />],
  ].filter(Boolean) as [string, string, ReactNode][];
  return (
    <div className="mx-auto max-w-5xl pb-28 md:pb-12">
      <header className="no-print flex items-center gap-2 px-4 py-3 sm:px-6">
        <div className="mr-auto hidden md:block">
          <Brand href="/patient" />
        </div>
        <div className="flex min-w-0 items-center gap-2 max-md:mr-auto">
          <Avatar seed={active.id} size={40} />
          <PatientSwitch people={people} active={active.id} label={t.patient.switch} />
        </div>
        <NavLink
          href="/patient/notifications"
          className="btn relative"
          data-variant="ghost"
          data-icon
          aria-label={`${t.patient.notifications}${unread!.n ? ` (${unread!.n})` : ""}`}
        >
          <Inbox size={22} />
          {unread!.n > 0 && <span className="absolute right-2.5 top-2.5 size-2.5 rounded-full bg-live" />}
        </NavLink>
        <Menu
          label={
            <span role="button" className="btn" data-variant="ghost" data-icon aria-label={t.patient.more}>
              <MenuIcon size={22} />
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
