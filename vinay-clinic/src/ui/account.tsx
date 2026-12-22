"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import type { Messages } from "@/messages/en";
import { Button } from "./core";
import { ActionForm, Field, Select, Submit, Tick } from "./form";
import { toast } from "./toast";

type Text = { t: Messages["account"]; failed: string };

export const PasswordForm = ({ t, failed }: Text) => (
  <ActionForm
    reset
    className="grid items-end gap-5 sm:grid-cols-2"
    action={async (_, data) => {
      const { error } = await authClient.changePassword({
        currentPassword: String(data.get("current")),
        newPassword: String(data.get("next")),
        revokeOtherSessions: true,
      });
      return error ? { error: failed } : { ok: t.changed };
    }}
  >
    <Field label={t.current} name="current" type="password" required autoComplete="current-password" />
    <Field
      label={t.next}
      name="next"
      type="password"
      required
      minLength={10}
      maxLength={128}
      autoComplete="new-password"
    />
    <div>
      <Submit variant="soft">{t.save}</Submit>
    </div>
  </ActionForm>
);

export function MailForm({ t, failed, language, email }: Text & { language: string; email: boolean }) {
  const router = useRouter();
  return (
    <ActionForm
      className="grid items-end gap-5 sm:grid-cols-2"
      onDone={() => router.refresh()}
      action={async (_, data) => {
        const { error } = await authClient.updateUser({
          language: data.get("language") === "ne" ? "ne" : "en",
          emailUpdates: data.get("email") === "on",
        });
        return error ? { error: failed } : { ok: t.save };
      }}
    >
      <Select
        label={t.language}
        name="language"
        defaultValue={language}
        options={[
          ["en", "English"],
          ["ne", "नेपाली"],
        ]}
      />
      <Tick label={t.email} name="email" defaultChecked={email} />
      <div>
        <Submit variant="soft">{t.save}</Submit>
      </div>
    </ActionForm>
  );
}

export function SignOutOthers({ t }: { t: Messages["account"] }) {
  const router = useRouter();
  return (
    <Button
      onClick={async () => {
        const { error } = await authClient.revokeOtherSessions();
        if (!error) {
          toast(t.signedOut);
          router.refresh();
        }
      }}
    >
      {t.signOutOthers}
    </Button>
  );
}
