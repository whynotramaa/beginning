import { withActor } from "@/lib/db";
import { i18n } from "@/lib/i18n";
import { requirePatient } from "@/lib/session";
import { Button, Card, Empty, Page } from "@/ui/core";
import { NoticeList, type Notice } from "@/ui/notice-list";
import { readNotices } from "../actions";

export const metadata = { title: "Notifications" };

export default async function Notifications() {
  const [{ t, lang }, { actor }] = await Promise.all([i18n(), requirePatient()]);
  const items = await withActor(
    actor,
    (q) => q<Notice>`select * from notifications where user_id = ${actor.userId} order by created_at desc limit 50`,
  );
  return (
    <Page
      title={t.notices.title}
      action={
        items.some((n) => !n.read_at) && (
          <form action={readNotices}>
            <Button type="submit">{t.notices.readAll}</Button>
          </form>
        )
      }
    >
      <Card>
        {items.length ? (
          <NoticeList items={items} lang={lang} />
        ) : (
          <Empty title={t.notices.none}>{t.notices.noneLead}</Empty>
        )}
      </Card>
    </Page>
  );
}
