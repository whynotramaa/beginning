import { audit } from "@/lib/clinic/common";
import { csvCell, daily, range, report } from "@/lib/clinic/reports";
import { withActor } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { requireStaff } from "@/lib/session";

export async function GET(request: Request) {
  const { actor } = await requireStaff();
  const query = new URL(request.url).searchParams;
  let days;
  try {
    days = range(query.get("range") ?? "today", query.get("from") ?? undefined, query.get("to") ?? undefined);
  } catch (e) {
    if (e instanceof AppError) return new Response(e.message, { status: 400 });
    throw e;
  }
  const [summary, chart] = await Promise.all([report(actor, days), daily(actor, days)]);
  await withActor(actor, (q) => audit(q, actor, "report.export", "report", `${days.from}/${days.to}`));
  const money = new Set(["received", "outstanding", "medicine_sales"]);
  const rows = [
    ["measure", "value"],
    ["from", days.from],
    ["to", days.to],
    ...Object.entries(summary).map(([k, v]) => (money.has(k) ? [`${k}_npr`, Number(v) / 100] : [k, v])),
    [],
    ["day", "patients"],
    ...chart.map((d) => [d.day, d.patients]),
  ];
  return new Response(`\uFEFF${rows.map((r) => r.map(csvCell).join(",")).join("\r\n")}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="clinic-report-${days.from}-${days.to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
