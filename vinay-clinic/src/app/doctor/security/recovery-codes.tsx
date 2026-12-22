"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { ActionForm, Field, Submit } from "@/ui/form";
import { RecoveryList } from "@/ui/recovery-list";

export function RecoveryCodes() {
  const [codes, setCodes] = useState<string[]>([]);
  if (codes.length) return <RecoveryList codes={codes} />;
  return (
    <ActionForm
      quiet
      className="grid max-w-md justify-items-start gap-4 *:first:w-full"
      action={async (_, data) => {
        const { data: made, error } = await authClient.twoFactor.generateBackupCodes({
          password: String(data.get("password")),
        });
        if (error) return { error: "That password is not right." };
        setCodes(made.backupCodes);
        return { ok: "New codes ready" };
      }}
    >
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        hint="New codes replace the old ones."
      />
      <Submit variant="soft">Make new codes</Submit>
    </ActionForm>
  );
}
