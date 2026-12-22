"use client";

import { useActionState } from "react";
import { CopyButton } from "@/ui/interactive";
import { Hidden } from "@/ui/form";
import { Button } from "@/ui/core";
import { claimCode } from "../actions";

export function ClaimCode({ patient }: { patient: string }) {
  const [state, create, pending] = useActionState(claimCode, null);
  return (
    <form action={create} className="flex flex-wrap items-center gap-3">
      <Hidden id={patient} />
      {state?.ok ? (
        <>
          <output className="num rise text-title font-semibold tracking-wider">{state.ok}</output>
          <CopyButton text={state.ok} label="Copy" copied="Copied" />
        </>
      ) : (
        <Button type="submit" disabled={pending}>
          Create family code
        </Button>
      )}
      {state?.error && (
        <p role="alert" className="text-live">
          {state.error}
        </p>
      )}
      <p className="w-full text-label text-ink3">
        Check who they are first. The code works once, for 24 hours, and links this record to their account.
      </p>
    </form>
  );
}
