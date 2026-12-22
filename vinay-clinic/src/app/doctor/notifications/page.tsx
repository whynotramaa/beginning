import { readNotices } from "@/app/patient/actions";
import { withActor } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { Button, Card, Empty, Page } from "@/ui/core";
import { NoticeList, type Notice } from "@/ui/notice-list";

export const metadata = { title: "Notifications" };

export default async function Notifications() {
  const { actor } = await requireStaff();
  const items = await withActor(
    actor,
    (q) => q<Notice>`select * from notifications where user_id = ${actor.userId} order by created_at desc limit 50`,
  );
  return (
    <Page
      title="Notifications"
      action={
        items.some((n) => !n.read_at) && (
          <form action={readNotices}>
            <Button type="submit">Mark all read</Button>
          </form>
        )
      }
    >
      <Card>{items.length ? <NoticeList items={items} lang="en" /> : <Empty title="Nothing new" />}</Card>
    </Page>
  );
}
