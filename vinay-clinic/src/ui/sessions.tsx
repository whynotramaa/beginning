import { headers } from "next/headers";
import { Laptop } from "runeicons-react";
import { auth } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";
import { i18n } from "@/lib/i18n";
import { session } from "@/lib/session";
import { SignOutOthers } from "./account";
import { Badge, Card } from "./core";

const device = (agent?: string | null) =>
  [/iPhone|iPad|Android|Windows|Mac|Linux/.exec(agent ?? "")?.[0], /Edg|Firefox|Chrome|Safari/.exec(agent ?? "")?.[0]]
    .filter(Boolean)
    .join(", ") || "Unknown";

export async function Sessions() {
  const [{ t, lang }, current, all] = await Promise.all([
    i18n(),
    session(),
    auth().api.listSessions({ headers: await headers() }),
  ]);
  return (
    <Card title={t.account.sessions} action={all.length > 1 && <SignOutOthers t={t.account} />}>
      <ul className="rows">
        {all.map((s) => (
          <li key={s.id} className="flex items-center gap-3">
            <span className="text-ink3">
              <Laptop size={22} />
            </span>
            <span className="flex-1">
              <span className="block font-medium">{device(s.userAgent)}</span>
              <span className="text-label text-ink3">{fmtDateTime(s.updatedAt, lang)}</span>
            </span>
            {s.token === current?.token && <Badge tone="good">{t.account.thisDevice}</Badge>}
          </li>
        ))}
      </ul>
    </Card>
  );
}
