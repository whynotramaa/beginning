"use server";

import { z } from "zod";
import { staffAction, text } from "@/lib/action";
import { amend, finalize, release, saveDraft } from "@/lib/clinic/encounters";
import { errorMessage } from "@/lib/errors";
import { requireStaff } from "@/lib/session";

const id = z.uuid();

export async function autosave(
  encounter: string,
  version: number,
  chart: unknown,
  notes: string,
): Promise<{ version: number } | { error: string }> {
  const { actor } = await requireStaff();
  try {
    return {
      version: await saveDraft(
        actor,
        id.parse(encounter),
        z.number().int().parse(version),
        chart,
        z.string().parse(notes),
      ),
    };
  } catch (e) {
    return { error: await errorMessage(e) };
  }
}

export const finish = staffAction(async (actor, data) => {
  await finalize(actor, id.parse(data.get("id")), z.coerce.number().int().parse(data.get("version")));
  return "Consultation finalized";
});

export const share = staffAction(async (actor, data) => {
  await release(actor, id.parse(data.get("id")));
  return "Shared with the patient";
});

export const reopen = staffAction(async (actor, data) => amend(actor, id.parse(data.get("id")), text(data, "reason")));
