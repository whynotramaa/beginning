import { FileDown } from "runeicons-react";
import { daily, range, report } from "@/lib/clinic/reports";
import { fmtDate, npr } from "@/lib/format";
import { requireStaff } from "@/lib/session";
import { Alert, Button, Card, Page, Stat } from "@/ui/core";
import { Field } from "@/ui/form";
import { Bars } from "./bars";

export const metadata = { title: "Reports" };
const LABELS = [
  ["today", "Today"],
  ["week", "This week"],
  ["month", "This month"],
  ["custom", "Choose dates"],
] as const;

export default async function Reports({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; from?: string; to?: string }>;
}) {
  const [{ actor, features }, query] = await Promise.all([requireStaff(), searchParams]);
  const kind = LABELS.some(([k]) => k === query.range) ? query.range! : "week";
  let days,
    problem = "";
  try {
    days = range(kind, query.from, query.to);
  } catch (e) {
    days = range("month");
    if (query.from) problem = (e as Error).message;
  }
  const [r, chart] = await Promise.all([report(actor, days), daily(actor, days)]);
  const groups = [
    [
      "Visits",
      [
        ["Patients seen or waiting", r.patients],
        ["Finished consultations", r.completed],
        ["Walk-ins", r.walk_ins],
        ["Average wait", r.wait_minutes === null ? "No data" : `${r.wait_minutes} min`],
        ["Booked visits", r.booked],
        ["Cancelled", r.cancelled],
        ["Did not come", r.no_show],
        ["Follow-ups kept", `${r.follow_ups_kept} of ${r.follow_ups_due}`],
      ],
    ],
    [
      "Money",
      [
        ["Received", npr(r.received)],
        ["Still to collect, all time", npr(r.outstanding)],
        ...(features.pharmacy ? [["Medicine billed", npr(r.medicine_sales)]] : []),
      ],
    ],
    [
      "Care",
      [
        ...(features.panchakarma ? [["Therapy sessions done", r.therapy_done]] : []),
        ...(features.memberships ? [["New packages", r.members_new]] : []),
      ],
    ],
  ] as [string, [string, string | number][]][];
  return (
    <Page
      title="Reports"
      lead={`${fmtDate(days.from)} to ${fmtDate(days.to)}`}
      action={
        <a
          className="btn"
          data-variant="soft"
          href={`/doctor/reports/export?${new URLSearchParams({ range: "custom", ...days })}`}
          download
        >
          <FileDown size={20} />
          Export CSV
        </a>
      }
    >
      <nav
        className="seg justify-self-start max-sm:grid-flow-row! max-sm:grid-cols-2 max-sm:rounded-card!"
        aria-label="Dates"
      >
        {LABELS.map(([k, label]) => (
          <a key={k} href={`?range=${k}`} aria-current={k === kind ? "page" : undefined}>
            {label}
          </a>
        ))}
      </nav>
      {kind === "custom" && (
        <form className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="range" value="custom" />
          <Field label="From" type="date" name="from" defaultValue={days.from} required />
          <Field label="To" type="date" name="to" defaultValue={days.to} required />
          <Button type="submit">Show</Button>
        </form>
      )}
      {problem && <Alert tone="live" title={problem} />}
      {chart.length > 1 && (
        <Card title="Patients per day">
          <Bars days={chart} />
        </Card>
      )}
      {groups.map(
        ([title, items]) =>
          items.length > 0 && (
            <section key={title}>
              <h2 className="mb-3 text-heading">{title}</h2>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {items.map(([label, value]) => (
                  <Stat key={label} label={label} value={value} />
                ))}
              </div>
            </section>
          ),
      )}
    </Page>
  );
}
