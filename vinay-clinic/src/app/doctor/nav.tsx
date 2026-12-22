import type { ReactNode } from "react";
import {
  Archive,
  Calendar,
  ChartBar,
  AlarmClock,
  BookBookmark,
  Gift,
  Hand,
  History,
  Inbox,
  LayoutGrid,
  ClipboardList,
  Cross,
  MessageCircle,
  Receipt,
  Settings,
  ShieldCheck,
  Users,
} from "runeicons-react";
import type { Flags } from "@/lib/clinic/features";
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
        ["/doctor", "Overview", <LayoutGrid key="i" size={18} />],
        ["/doctor/queue", "Queue", <ClipboardList key="i" size={18} />, waiting],
        ["/doctor/appointments", "Appointments", <Calendar key="i" size={18} />],
        ["/doctor/follow-ups", "Follow-ups", <AlarmClock key="i" size={18} />],
      ],
    ],
    [
      "Clinical work",
      [
        ["/doctor/patients", "Patients", <Users key="i" size={18} />],
        ["/doctor/medicines", "Medicines", <Cross key="i" size={18} />],
        ["/doctor/templates", "Templates", <BookBookmark key="i" size={18} />],
      ],
    ],
    [
      "Communication",
      [
        features.messaging && ["/doctor/messages", "Messages", <MessageCircle key="i" size={18} />, unread],
        ["/doctor/notifications", "Notifications", <Inbox key="i" size={18} />, notices],
      ],
    ],
    [
      "Clinic operations",
      [
        ["/doctor/billing", "Billing", <Receipt key="i" size={18} />],
        features.pharmacy && ["/doctor/pharmacy", "Pharmacy", <Archive key="i" size={18} />],
        features.panchakarma && ["/doctor/panchakarma", "Panchakarma", <Hand key="i" size={18} />],
        features.memberships && ["/doctor/packages", "Packages", <Gift key="i" size={18} />],
      ],
    ],
    [
      "Administration",
      [
        ["/doctor/reports", "Reports", <ChartBar key="i" size={18} />],
        ["/doctor/settings", "Settings", <Settings key="i" size={18} />],
        ["/doctor/audit", "Audit log", <History key="i" size={18} />],
        ["/doctor/security", "Security", <ShieldCheck key="i" size={18} />],
      ],
    ],
  ];
  return (
    <nav className="grid gap-4" aria-label="Workspace">
      {groups.map(([title, items]) => (
        <div key={title}>
          <p className="px-2.5 pb-1 text-label text-ink3">{title}</p>
          {items
            .filter((i) => i !== false)
            .map(([href, label, icon, count]) => (
              <NavLink key={href} href={href} exact={href === "/doctor"} className="nav-item">
                <span>{icon}</span>
                {label}
                {Boolean(count) && (
                  <span className="num ml-auto rounded-full bg-s3 px-2 text-label font-medium text-ink">{count}</span>
                )}
              </NavLink>
            ))}
        </div>
      ))}
    </nav>
  );
}
