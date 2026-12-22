import { i18n } from "@/lib/i18n";
import { requirePatient } from "@/lib/session";
import { MailForm, PasswordForm } from "@/ui/account";
import { Card, Facts, Page } from "@/ui/core";
import { Sessions } from "@/ui/sessions";

export const metadata = { title: "Account" };

export default async function Account() {
  const [{ t }, { user }] = await Promise.all([i18n(), requirePatient()]);
  const text = { t: t.account, failed: t.auth.failed };
  return (
    <Page title={t.account.title}>
      <Card title={t.account.details}>
        <Facts
          items={[
            [t.person.name, user.name],
            [t.auth.email, user.email],
            [t.person.phone, user.phone],
          ]}
        />
        <div className="mt-6 border-t border-line pt-6">
          <MailForm {...text} language={user.language ?? "en"} email={user.emailUpdates !== false} />
        </div>
      </Card>
      <Card title={t.account.password}>
        <PasswordForm {...text} />
      </Card>
      <Sessions />
    </Page>
  );
}
