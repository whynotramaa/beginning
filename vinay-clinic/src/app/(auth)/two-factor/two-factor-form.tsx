"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/ui/core";
import { AuthForm, text, type AuthText } from "../auth-form";
import { CodeInput } from "../code-input";
import { Field } from "@/ui/form";

export function TwoFactorForm({ t }: { t: AuthText }) {
  const [recovery, setRecovery] = useState(false);
  return (
    <>
      <AuthForm
        label={t.verify}
        submit={async (data) => {
          const code = text(data, "code");
          const { error } = recovery
            ? await authClient.twoFactor.verifyBackupCode({ code })
            : await authClient.twoFactor.verifyTotp({ code });
          if (error) return error.status === 429 ? t.limited : t.wrongCode;
          location.assign("/doctor");
        }}
      >
        {recovery ? (
          <Field key="r" label={t.recovery} name="code" required autoComplete="off" autoCapitalize="none" />
        ) : (
          <CodeInput label={t.code} />
        )}
      </AuthForm>
      <Button variant="ghost" onClick={() => setRecovery((r) => !r)}>
        {recovery ? t.useCode : t.useRecovery}
      </Button>
    </>
  );
}
