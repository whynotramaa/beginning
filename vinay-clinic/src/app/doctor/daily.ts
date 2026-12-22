"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { staffAction, text } from "@/lib/action";
import { book, cancel, markNoShow, reschedule } from "@/lib/clinic/booking";
import { sendMessage } from "@/lib/clinic/messages";
import { TRANSITIONS, callNext, checkIn, decideUrgent, transition, type Action } from "@/lib/clinic/queue";
import { withActor } from "@/lib/db";
import { token } from "@/lib/format";

const id = z.uuid();
const instant = z.iso.datetime().transform((s) => new Date(s));

export const next = staffAction(async (actor) => {
  await callNext(actor);
  return "Called";
});

export const moveEntry = staffAction(async (actor, data) => {
  const action = z.enum(Object.keys(TRANSITIONS) as [Action, ...Action[]]).parse(data.get("to"));
  const encounter = await transition(actor, id.parse(data.get("entry")), action);
  if (encounter) redirect(`/doctor/consultations/${encounter}`);
});

export const decide = staffAction(async (actor, data) =>
  decideUrgent(actor, id.parse(data.get("id")), data.get("approve") === "yes"),
);

export const giveToken = staffAction(async (actor, data) => {
  const entry = await checkIn(actor, {
    patientId: id.parse(data.get("patient")),
    appointmentId: text(data, "visit") || undefined,
  });
  return `Token ${token(entry.token)}`;
});

export const bookFor = staffAction(async (actor, data) => {
  await book(actor, {
    patientId: id.parse(data.get("patient")),
    serviceId: id.parse(data.get("service")),
    startsAt: instant.parse(data.get("slot")),
    reason: text(data, "reason").slice(0, 500),
    requestKey: id.parse(data.get("request_key")),
  });
  return "Visit booked";
});

export const moveFor = staffAction(async (actor, data) => {
  await reschedule(actor, id.parse(data.get("visit")), instant.parse(data.get("slot")));
  return "Visit moved";
});

export const cancelFor = staffAction(async (actor, data) => {
  await cancel(actor, id.parse(data.get("visit")));
  return "Visit cancelled";
});

export const missed = staffAction(async (actor, data) => markNoShow(actor, id.parse(data.get("visit"))));

export const closeFollowUp = staffAction(async (actor, data) => {
  await withActor(
    actor,
    (q) =>
      q`update follow_ups set status = ${data.get("status") === "DONE" ? "DONE" : "CANCELLED"} where id = ${id.parse(data.get("id"))} and status = 'OPEN'`,
  );
});

export const reply = staffAction(async (actor, data) =>
  sendMessage(actor, id.parse(data.get("patient")), z.string().min(1).max(2000).parse(text(data, "body"))),
);
