import { DocumentLink } from "@/ui/document-link";
import { documents } from "@/lib/clinic/documents";
import { withActor } from "@/lib/db";
import { fmtDate } from "@/lib/format";
import { i18n } from "@/lib/i18n";
import { requirePatient } from "@/lib/session";
import { Badge, Card, Empty, Page } from "@/ui/core";
import { ActionForm, Hidden, HoldSubmit } from "@/ui/form";
import { Upload } from "@/ui/upload";
import { withdrawDocument } from "../actions";

export const metadata = { title: "Reports" };

export default async function Documents() {
  const [{ t, lang }, { actor, active, features }] = await Promise.all([i18n(), requirePatient()]);
  if (!features.documents) return <Empty title={t.documents.off} />;
  const items = await withActor(actor, (q) => documents(q, active.id));
  return (
    <Page title={t.documents.title} lead={`${active.full_name}. ${t.documents.lead}`}>
      <Upload patient={active.id} t={t.documents} />
      <Card>
        {items.length ? (
          <ul className="rows">
            {items.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-3">
                <DocumentLink id={d.id} name={d.filename} detail={fmtDate(d.created_at, lang)} />
                <Badge tone={d.status === "ACCEPTED" ? "good" : undefined}>{t.documents[d.status as "RECEIVED"]}</Badge>
                {d.status === "RECEIVED" && (
                  <ActionForm action={withdrawDocument}>
                    <Hidden id={d.id} />
                    <HoldSubmit size="sm" hint={t.visits.hold}>
                      {t.documents.remove}
                    </HoldSubmit>
                  </ActionForm>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <Empty title={t.documents.none} />
        )}
      </Card>
    </Page>
  );
}
