import type { ReactNode } from "react";
import {
  Archive,
  Calendar,
  ChartBar,
  AlarmClock,
  BookBookmark,
  Gift,
  History,
  Inbox,
  LayoutGrid,
  ClipboardList,
  MessageCircle,
  Plant,
  Receipt,
  Settings,
  ShieldCheck,
  Users,
} from "runeicons-react";
import type { Flags } from "@/lib/clinic/features";
import { TherapyIcon } from "@/ui/art";
import { NavLink } from "@/ui/interactive";

type Item = [href: string, label: string, icon: ReactNode, count?: number];

export function DoctorNav({
  features,
  waiting,
  unread,
  notices,
}: {
  features: Flags;
  waiting: number;
  unread: number;
  notices: number;
}) {
  const groups: [string, (Item | false)[]][] = [
    [
      "Daily work",
      [
        ["/doctor", "Overview", <LayoutGrid key="i" size={20} />],
        ["/doctor/queue", "Queue", <ClipboardList key="i" size={20} />, waiting],
        ["/doctor/appointments", "Appointments", <Calendar key="i" size={20} />],
        ["/doctor/follow-ups", "Follow-ups", <AlarmClock key="i" size={20} />],
      ],
    ],
    [
      "Clinical work",
      [
        ["/doctor/patients", "Patients", <Users key="i" size={20} />],
        ["/doctor/medicines", "Medicines", <Plant key="i" size={20} />],
        ["/doctor/templates", "Templates", <BookBookmark key="i" size={20} />],
      ],
    ],
    [
      "Communication",
      [
        features.messaging && ["/doctor/messages", "Messages", <MessageCircle key="i" size={20} />, unread],
        ["/doctor/notifications", "Notifications", <Inbox key="i" size={20} />, notices],
      ],
    ],
    [
      "Clinic operations",
      [
        ["/doctor/billing", "Billing", <Receipt key="i" size={20} />],
        features.pharmacy && ["/doctor/pharmacy", "Pharmacy", <Archive key="i" size={20} />],
        features.panchakarma && ["/doctor/panchakarma", "Panchakarma", <TherapyIcon key="i" />],
        features.memberships && ["/doctor/packages", "Packages", <Gift key="i" size={20} />],
      ],
    ],
    [
      "Administration",
      [
        ["/doctor/reports", "Reports", <ChartBar key="i" size={20} />],
        ["/doctor/settings", "Settings", <Settings key="i" size={20} />],
        ["/doctor/audit", "Audit log", <History key="i" size={20} />],
        ["/doctor/security", "Security", <ShieldCheck key="i" size={20} />],
      ],
    ],
  ];
  return (
    <nav className="grid gap-4" aria-label="Workspace">
      {groups.map(([title, items]) => (
        <div key={title}>
          <p className="mb-1 px-3 text-label text-ink3">{title}</p>
          {items
            .filter((i) => i !== false)
            .map(([href, label, icon, count]) => (
              <NavLink key={href} href={href} exact={href === "/doctor"} className="nav-item">
                <span>{icon}</span>
                {label}
                {Boolean(count) && (
                  <span className="num ml-auto rounded-full bg-s3 px-2 text-label font-semibold text-ink">{count}</span>
                )}
              </NavLink>
            ))}
        </div>
      ))}
    </nav>
  );
}
