import { withActor } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";
import { requireStaff } from "@/lib/session";
import { ButtonLink, Card, Page } from "@/ui/core";

export const metadata = { title: "Audit log" };
type Row = { id: number; action: string; entity: string; entity_id: string; at: Date; name: string | null };
const SIZE = 50;

export default async function Audit({ searchParams }: { searchParams: Promise<{ before?: string }> }) {
  const [{ actor }, { before }] = await Promise.all([requireStaff(), searchParams]);
  const cursor = Number.isSafeInteger(Number(before)) && before ? Number(before) : null;
  const rows = await withActor(
    actor,
    (q) => q<Row>`select a.*, u.name from audit_events a left join "user" u on u.id = a.actor
    where ${cursor}::bigint is null or a.id < ${cursor}::bigint order by a.id desc limit ${SIZE + 1}`,
  );
  return (
    <Page title="Audit log" lead="Who did what, and when. Entries cannot be changed.">
      <Card className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>When</th>
              <th>Who</th>
              <th>Action</th>
              <th className="max-sm:hidden">Item</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, SIZE).map((r) => (
              <tr key={r.id}>
                <td className="num">{fmtDateTime(r.at)}</td>
                <td>{r.name ?? "System"}</td>
                <td>{r.action.replaceAll(/[._]/g, " ")}</td>
                <td className="break-all text-label text-ink3 max-sm:hidden">
                  {r.entity} {r.entity_id}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {rows.length > SIZE && (
        <div>
          <ButtonLink href={`?before=${rows[SIZE - 1]!.id}`}>Older entries</ButtonLink>
        </div>
      )}
    </Page>
  );
}
