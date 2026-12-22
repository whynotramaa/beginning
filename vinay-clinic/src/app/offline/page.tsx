import { i18n } from "@/lib/i18n";
import { Empty } from "@/ui/core";

export default async function Offline() {
  const { t } = await i18n();
  return (
    <main className="grid min-h-dvh place-items-center">
      <Empty
        title={t.common.offline}
        action={
          <a className="btn" data-variant="primary" href="/go">
            {t.common.retry}
          </a>
        }
      >
        {t.common.offlineLead}
      </Empty>
    </main>
  );
}
