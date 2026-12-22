"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { CopyButton } from "@/ui/interactive";
import { AuthForm, Password, authError, text, type AuthText } from "../auth-form";
import { CodeInput } from "../code-input";

type Setup = { qr: string; secret: string; codes: string[] };

export function MfaSetup({ t }: { t: AuthText }) {
  const [setup, setSetup] = useState<Setup | null>(null);
  if (!setup) {
    return (
      <AuthForm label="Continue" submit={async (data) => {
        const { data: made, error } = await authClient.twoFactor.enable({ password: String(data.get("password")) });
        if (error || !made || !("totpURI" in made)) return authError(error, t);
        const { toDataURL } = await import("qrcode");
        setSetup({ qr: await toDataURL(made.totpURI, { margin: 1, width: 480 }), secret: new URL(made.totpURI).searchParams.get("secret") ?? "", codes: made.backupCodes });
      }}>
        <Password t={t} />
      </AuthForm>
    );
  }
  return (
    <div className="rise grid gap-6">
      <div className="flex flex-wrap items-center gap-5">
        <img src={setup.qr} width={176} height={176} alt="QR code for your authenticator app" className="rounded-control border border-line" />
        <div className="grid min-w-40 flex-1 gap-2"><p className="text-ink2">Scan this with an authenticator app, or type the key:</p><code className="break-all text-label">{setup.secret}</code></div>
      </div>
      <div className="card grid gap-3">
        <p className="font-semibold">Recovery codes</p><p className="text-ink2">Each works once if you lose your phone. Keep them somewhere safe. They are not shown again.</p>
        <ul className="grid grid-cols-2 gap-1 font-mono text-label">{setup.codes.map((c) => <li key={c}>{c}</li>)}</ul>
        <CopyButton text={setup.codes.join("\n")} label="Copy codes" copied="Copied" />
      </div>
      <AuthForm label="Turn on and open workspace" submit={async (data) => {
        const { error } = await authClient.twoFactor.verifyTotp({ code: text(data, "code") });
        if (error) return t.wrongCode;
        location.assign("/doctor");
      }}>
        <CodeInput label={t.code} />
      </AuthForm>
    </div>
  );
}
