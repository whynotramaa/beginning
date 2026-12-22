"use client";

import { useState, type ReactNode } from "react";
import type { Messages } from "@/messages/en";
import { ActionForm, Field, Submit, Tick } from "@/ui/form";

export type AuthText = Messages["auth"];
type Failure = { code?: string; status?: number } | null | undefined;

export function authError(error: Failure, t: AuthText) {
  if (error?.status === 429) return t.limited;
  if (error?.code === "EMAIL_NOT_VERIFIED") return t.unverified;
  if (error?.code === "INVALID_EMAIL_OR_PASSWORD" || error?.code === "INVALID_EMAIL") return t.bad;
  return t.failed;
}

export function AuthForm({
  submit,
  label,
  children,
}: {
  submit: (data: FormData) => Promise<string | void>;
  label: string;
  children: ReactNode;
}) {
  return (
    <ActionForm
      quiet
      className="grid gap-5"
      action={async (_, data) => {
        const error = await submit(data);
        return error ? { error } : { ok: "ok" };
      }}
    >
      {children}
      <Submit size="lg" className="w-full">
        {label}
      </Submit>
    </ActionForm>
  );
}

export function Password({
  t,
  name = "password",
  label = t.password,
  isNew,
}: {
  t: AuthText;
  name?: string;
  label?: string;
  isNew?: boolean;
}) {
  const [shown, setShown] = useState(false);
  return (
    <div className="grid gap-1">
      <Field
        label={label}
        name={name}
        type={shown ? "text" : "password"}
        required
        minLength={isNew ? 10 : undefined}
        maxLength={128}
        autoComplete={isNew ? "new-password" : "current-password"}
        hint={isNew ? t.passwordHint : undefined}
      />
      <Tick label={t.show} checked={shown} onChange={(e) => setShown(e.target.checked)} />
    </div>
  );
}
export const text = (data: FormData, name: string) => String(data.get(name) ?? "").trim();
