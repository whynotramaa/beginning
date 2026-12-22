import { ShieldCheck } from "runeicons-react";
import { requireStaff } from "@/lib/session";
import { en } from "@/messages/en";
import { PasswordForm } from "@/ui/account";
import { Alert, Card, Facts, Page } from "@/ui/core";
import { Sessions } from "@/ui/sessions";
import { RecoveryCodes } from "./recovery-codes";

export const metadata = { title: "Security" };

export default async function Security() {
  const { user } = await requireStaff();
  return (
    <Page title="Security">
      <Alert tone="good" icon={<ShieldCheck size={18} />} title="Two-step sign-in is on">
        You are signed out after 12 hours.
      </Alert>
      <Card title="Your sign-in">
        <Facts
          items={[
            ["Name", user.name],
            ["Email", user.email],
          ]}
        />
      </Card>
      <Card title="Recovery codes">
        <RecoveryCodes />
      </Card>
      <Card title="Change password">
        <PasswordForm t={en.account} failed={en.auth.failed} />
      </Card>
      <Sessions />
    </Page>
  );
}
