import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { recordDose, schedule } from "@/lib/clinic/adherence";
import {
  createInvoice,
  issueInvoice,
  listInvoices,
  paymentState,
  recordPayment,
  voidInvoice,
} from "@/lib/clinic/billing";
import { book, cancel, freeSlots, reschedule } from "@/lib/clinic/booking";
import { limit } from "@/lib/clinic/common";
import { download, upload } from "@/lib/clinic/documents";
import { amend, finalize, release, releasedFor, saveDraft } from "@/lib/clinic/encounters";
import { activate, createPackage, memberships, redeem } from "@/lib/clinic/memberships";
import { sendMessage, thread } from "@/lib/clinic/messages";
import { flushOutbox, queueReminders } from "@/lib/clinic/outbox";
import { createPlan, scheduleSession } from "@/lib/clinic/panchakarma";
import {
  createClaim,
  createOwnProfile,
  profiles,
  redeemClaim,
  registerWalkIn,
  revokeLink,
} from "@/lib/clinic/patients";
import { addBatch, adjustStock, batches, dispense, dispensingQueue } from "@/lib/clinic/pharmacy";
import {
  callNext,
  checkIn,
  decideUrgent,
  liveTokens,
  pendingUrgent,
  publicBoard,
  requestUrgent,
  todayQueue,
  transition,
} from "@/lib/clinic/queue";
import { report } from "@/lib/clinic/reports";
import { PUBLIC, SYSTEM, pool, withActor, type Actor } from "@/lib/db";
import { today } from "@/lib/format";
import { chart, code, inDays, openAllDay, patient, person, service, user } from "./helpers";

const send = vi.hoisted(() => vi.fn());
vi.mock("resend", () => ({
  Resend: class {
    emails = { send };
  },
}));

let doctor: Actor & { userId: string };
let opd: string;

beforeAll(async () => {
  doctor = await user("DOCTOR,SUPER_ADMIN");
  opd = await service();
  await openAllDay();
});
afterAll(() => pool().end());

const clearQueue = () =>
  withActor(
    SYSTEM,
    (q) =>
      q`update queue_entries set status = 'CANCELLED' where status in ('WAITING', 'CALLED', 'IN_CONSULTATION', 'SKIPPED')`,
  );
const booking = (patientId: string, startsAt: Date) => ({
  patientId,
  serviceId: opd,
  startsAt,
  reason: "",
  requestKey: randomUUID(),
});
const slot = async (day: number, n = 0) => (await freeSlots(inDays(day), opd))[n]!;

async function consult(patientId: string, body = chart(), notes = "Private words") {
  await clearQueue();
  const entry = await checkIn(doctor, { patientId });
  await transition(doctor, entry.id, "call");
  const id = (await transition(doctor, entry.id, "start"))!;
  await finalize(doctor, id, await saveDraft(doctor, id, 1, body, notes));
  return id;
}

describe("row-level security", () => {
  it("runs as a role that cannot bypass policies", async () => {
    const { rows } = await pool().query(
      "select rolsuper, rolbypassrls, rolcreaterole from pg_roles where rolname = current_user",
    );
    expect(rows[0]).toEqual({ rolsuper: false, rolbypassrls: false, rolcreaterole: false });
    const open = await pool()
      .query(`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'
      and not (relrowsecurity and relforcerowsecurity) and relname not in ('user', 'session', 'account', 'verification', 'twoFactor', 'rateLimit', 'schema_migrations')`);
    expect(open.rows).toEqual([]);
  });

  it("hides one patient from another, and everything from the public", async () => {
    const a = await patient(),
      b = await patient();
    await book(a.actor, booking(a.patientId, await slot(3)));
    for (const actor of [b.actor, PUBLIC]) {
      await withActor(actor, async (q) => {
        expect(await q`select 1 from patients where id = ${a.patientId}`).toEqual([]);
        expect(await q`select 1 from appointments where patient_id = ${a.patientId}`).toEqual([]);
      });
    }
    await expect(book(b.actor, booking(a.patientId, await slot(3, 4)))).rejects.toEqual(code("NOT_FOUND"));
  });

  it("does not leak the actor to the next user of a pooled connection", async () => {
    await withActor(doctor, (q) => q`select 1`);
    const { rows } = await pool().query("select app_uid() uid, app_doctor() doctor");
    expect(rows[0]).toEqual({ uid: null, doctor: false });
  });

  it("keeps clinical content away from an administrator without the doctor role", async () => {
    const admin = await user("SUPER_ADMIN");
    const p = await patient();
    await consult(p.patientId);
    await withActor(admin, async (q) => {
      expect(await q`select 1 from encounters`).toEqual([]);
      expect(await q`select 1 from released_records`).toEqual([]);
    });
  });

  it("refuses to rewrite history", async () => {
    for (const table of ["encounter_revisions", "released_records", "payments", "audit_events", "stock_movements"]) {
      await expect(pool().query(`delete from ${table}`)).rejects.toMatchObject({ code: "42501" });
    }
    await expect(pool().query("update medicine_batches set quantity = 5")).rejects.toMatchObject({ code: "42501" });
  });
});

describe("booking", () => {
  it("gives a slot to exactly one of many simultaneous requests", async () => {
    const people = await Promise.all(Array.from({ length: 6 }, () => patient()));
    const startsAt = await slot(4);
    const results = await Promise.allSettled(people.map((p) => book(p.actor, booking(p.patientId, startsAt))));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    for (const r of results) if (r.status === "rejected") expect(r.reason).toEqual(code("SLOT_UNAVAILABLE"));
  });

  it("treats a repeated click as one booking", async () => {
    const p = await patient();
    const b = booking(p.patientId, await slot(5));
    const [x, y] = await Promise.all([book(p.actor, b), book(p.actor, b)]).catch(async () => [
      await book(p.actor, b),
      await book(p.actor, b),
    ]);
    expect(x).toBe(y);
  });

  it("rejects closed days, odd times and the past", async () => {
    const p = await patient();
    await withActor(
      { ...SYSTEM, admin: true },
      (q) => q`insert into availability_exceptions (kind, day) values ('consultation', ${inDays(9)})`,
    );
    expect(await freeSlots(inDays(9), opd)).toEqual([]);
    expect(await freeSlots(inDays(400), opd)).toEqual([]);
    const odd = new Date((await slot(6)).getTime() + 60_000);
    await expect(book(p.actor, booking(p.patientId, odd))).rejects.toEqual(code("SLOT_UNAVAILABLE"));
    await expect(book(p.actor, booking(p.patientId, new Date(Date.now() - 86_400_000)))).rejects.toEqual(
      code("SLOT_UNAVAILABLE"),
    );
  });

  it("moves a visit, keeps the old time on record and frees the slot", async () => {
    const p = await patient();
    const first = await slot(7),
      second = await slot(7, 3);
    const id = await book(p.actor, booking(p.patientId, first));
    await reschedule(p.actor, id, second);
    expect((await freeSlots(inDays(7), opd)).map(Number)).toContain(first.getTime());
    const events = await withActor(
      p.actor,
      (q) => q`select kind, from_starts_at from appointment_events where appointment_id = ${id} order by id`,
    );
    expect(events[1]).toEqual({ kind: "RESCHEDULED", from_starts_at: first });
    await cancel(p.actor, id);
    await expect(cancel(p.actor, id)).rejects.toEqual(code("INVALID_STATE"));
  });
});

describe("queue", () => {
  it("numbers tokens without gaps when check-ins collide", async () => {
    await clearQueue();
    const people = await Promise.all(Array.from({ length: 8 }, () => patient()));
    const tokens = (await Promise.all(people.map((p) => checkIn(doctor, { patientId: p.patientId }))))
      .map((e) => e.token)
      .sort((a, b) => a - b);
    expect(tokens).toEqual(tokens.map((_, i) => tokens[0]! + i));
  });

  it("puts approved urgent patients first without interrupting the consultation", async () => {
    await clearQueue();
    const [a, b, c] = [await patient("A One"), await patient("B Two"), await patient("C Three")];
    await checkIn(doctor, { patientId: a.patientId });
    await checkIn(doctor, { patientId: b.patientId });
    const last = await checkIn(doctor, { patientId: c.patientId });
    await callNext(doctor);
    const active = (await withActor(doctor, todayQueue)).find((e) => e.status === "CALLED")!;
    await transition(doctor, active.id, "start");
    await requestUrgent(c.actor, last.id, "Severe pain");
    await expect(requestUrgent(c.actor, last.id, "Again please")).rejects.toEqual(code("DUPLICATE"));
    await expect(decideUrgent(c.actor, randomUUID(), true)).rejects.toEqual(code("FORBIDDEN"));
    const [request] = await withActor(doctor, pendingUrgent);
    await decideUrgent(doctor, request!.id, true);
    expect((await liveTokens(c.actor))[0]).toMatchObject({
      ahead: 1,
      status: "WAITING",
      urgent: "APPROVED",
      waitMinutes: null,
    });
    expect((await liveTokens(b.actor))[0]).toMatchObject({ ahead: 2 });
    await callNext(doctor);
    const now = await withActor(doctor, todayQueue);
    expect(now.find((e) => e.status === "CALLED")!.patient_id).toBe(c.patientId);
    expect(now.find((e) => e.status === "IN_CONSULTATION")!.patient_id).toBe(a.patientId);
  });

  it("shows only tokens in the waiting room", async () => {
    const board = await publicBoard();
    expect(Object.keys(board).sort()).toEqual(["called", "inside", "updatedAt", "waiting"]);
    expect(JSON.stringify(board)).not.toMatch(/One|Two|Three|pain/);
  });

  it("rejects moves the state machine does not allow", async () => {
    await clearQueue();
    const p = await patient();
    const e = await checkIn(doctor, { patientId: p.patientId });
    await expect(transition(doctor, e.id, "complete")).rejects.toEqual(code("INVALID_STATE"));
    await expect(transition(p.actor, e.id, "call")).rejects.toEqual(code("FORBIDDEN"));
    await expect(checkIn(doctor, { patientId: p.patientId })).rejects.toEqual(code("ALREADY_QUEUED"));
  });
});

describe("clinical records", () => {
  it("shares only what the doctor released and keeps every version", async () => {
    const p = await patient();
    const id = await consult(p.patientId);
    const mine = () => withActor(p.actor, (q) => releasedFor(q, { patientId: p.patientId }));
    expect(await mine()).toEqual([]);
    await release(doctor, id);
    const [first] = await mine();
    expect(first!.content.assessment).toBe("Shared words");
    expect(JSON.stringify(first)).not.toMatch(/Doctor only|Private words|Cough/);
    expect(await withActor(p.actor, (q) => q`select 1 from encounters`)).toEqual([]);

    await expect(saveDraft(doctor, id, 3, chart(), "")).rejects.toEqual(code("INVALID_STATE"));
    await amend(doctor, id, "Wrong dose recorded");
    const v = await saveDraft(doctor, id, 4, chart({ shared: { assessment: "Corrected" } }), "");
    await expect(saveDraft(doctor, id, 4, chart(), "")).rejects.toEqual(code("CONFLICT"));
    await finalize(doctor, id, v);
    expect((await mine())[0]!.content.assessment).toBe("Shared words");
    await release(doctor, id);
    expect((await mine())[0]).toMatchObject({ revision: 2, amendment_reason: "Wrong dose recorded" });
    expect(await mine()).toHaveLength(1);
  });

  it("will not finalize an incomplete prescription", async () => {
    const p = await patient();
    await expect(consult(p.patientId, chart({ items: [{ name: "Medicine A" }] }))).rejects.toEqual(code("INCOMPLETE"));
  });

  it("records doses only for medicine that is due today", async () => {
    const p = await patient();
    const id = await consult(p.patientId);
    await release(doctor, id);
    const [dose] = await withActor(p.actor, (q) => schedule(q, p.patientId));
    expect(dose).toMatchObject({ slot: "morning", taken: null });
    await recordDose(p.actor, p.patientId, { ...dose!, taken: true });
    expect((await withActor(p.actor, (q) => schedule(q, p.patientId)))[0]!.taken).toBe(true);
    await expect(recordDose(p.actor, p.patientId, { ...dose!, slot: "night", taken: true })).rejects.toEqual(
      code("NOT_FOUND"),
    );
    expect(await withActor(p.actor, (q) => schedule(q, p.patientId, inDays(5)))).toEqual([]);
  });
});

describe("family access", () => {
  it("links a walk-in patient by one-time code and can be revoked", async () => {
    const p = await patient();
    const walkIn = await registerWalkIn(doctor, person("Hari Prasad"), true);
    await expect(registerWalkIn(doctor, person("hari prasad"), false)).rejects.toEqual(code("POSSIBLE_DUPLICATE"));
    const claim = await createClaim(doctor, walkIn);
    await expect(redeemClaim(p.actor, "WRONG-CODE1", "parent")).rejects.toEqual(code("INVALID"));
    await redeemClaim(p.actor, claim.toLowerCase(), "parent");
    await expect(redeemClaim((await patient()).actor, claim, "parent")).rejects.toEqual(code("INVALID"));
    expect((await withActor(p.actor, (q) => profiles(q, p.actor))).map((x) => x.id)).toContain(walkIn);
    await revokeLink(p.actor, walkIn);
    expect(await withActor(p.actor, (q) => q`select 1 from patients where id = ${walkIn}`)).toEqual([]);
    await expect(revokeLink(p.actor, p.patientId)).rejects.toEqual(code("NOT_FOUND"));
    await expect(createOwnProfile(p.actor, person(), "self")).rejects.toEqual(code("DUPLICATE"));
  });
});

describe("messages", () => {
  it("needs a visit and an open window", async () => {
    const p = await patient();
    await expect(sendMessage(p.actor, p.patientId, "Hello")).rejects.toEqual(code("NO_RELATIONSHIP"));
    await book(p.actor, booking(p.patientId, await slot(8)));
    await withActor(
      { ...SYSTEM, admin: true },
      (q) => q`insert into availability_exceptions (kind, day) values ('communication', ${today()})`,
    );
    await expect(sendMessage(p.actor, p.patientId, "Hello")).rejects.toEqual(code("CLOSED"));
    await sendMessage(doctor, p.patientId, "From the doctor");
    expect(await withActor(p.actor, (q) => thread(q, p.actor, p.patientId))).toHaveLength(1);
    const stranger = await patient();
    await expect(withActor(stranger.actor, (q) => thread(q, stranger.actor, p.patientId))).rejects.toEqual(
      code("NOT_FOUND"),
    );
  });
});

describe("money", () => {
  it("tracks payments, refunds and voids", async () => {
    const p = await patient();
    const id = await createInvoice(
      doctor,
      p.patientId,
      [{ description: "Consultation", quantity: 2, unit_paisa: 25_050 }],
      100,
    );
    const pay = (kind: "PAYMENT" | "REFUND", amount: number, requestKey = randomUUID()) =>
      recordPayment(doctor, id, { kind, amount, method: "cash", note: "", requestKey });
    const invoice = async (a: Actor = doctor) => (await withActor(a, (q) => listInvoices(q, { id })))[0];
    expect(await invoice(p.actor)).toBeUndefined();
    await expect(pay("PAYMENT", 100)).rejects.toEqual(code("INVALID_STATE"));
    await issueInvoice(doctor, id);
    const key = randomUUID();
    await pay("PAYMENT", 20_000, key);
    await pay("PAYMENT", 20_000, key);
    expect(await invoice(p.actor)).toMatchObject({ total_paisa: 50_000, paid_paisa: 20_000 });
    const race = await Promise.allSettled([pay("PAYMENT", 30_000), pay("PAYMENT", 30_000)]);
    expect(race.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(paymentState((await invoice())!)).toBe("PAID");
    await expect(voidInvoice(doctor, id, "mistake")).rejects.toEqual(code("INVALID_STATE"));
    await pay("REFUND", 50_000);
    await voidInvoice(doctor, id, "mistake");
    await expect(createInvoice(p.actor, p.patientId, [], 0)).rejects.toEqual(code("FORBIDDEN"));
  });
});

describe("pharmacy", () => {
  it("dispenses once, never below zero, and bills it", async () => {
    const [m] = await withActor(
      doctor,
      (q) => q<{ id: string }>`insert into medicines (name, formulation) values ('Medicine A', 'Vati') returning id`,
    );
    const batch = await addBatch(doctor, {
      medicineId: m!.id,
      batchNo: "B1",
      expiresOn: inDays(100),
      purchasedOn: today(),
      cost: 100,
      price: 250,
      location: "",
      quantity: 10,
    });
    const p = await patient();
    await consult(p.patientId);
    const request = (await withActor(doctor, dispensingQueue)).find((d) => d.patient_id === p.patientId)!;
    const pick = (quantity: number) => dispense(doctor, request.id, [{ batchId: batch, quantity, item: 0 }], "");
    await expect(pick(11)).rejects.toEqual(code("NO_STOCK"));
    const race = await Promise.allSettled([pick(4), pick(4)]);
    expect(race.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await withActor(doctor, batches)).find((b) => b.id === batch)!.quantity).toBe(6);
    const [inv] = await withActor(doctor, (q) => listInvoices(q, { patientId: p.patientId }));
    expect(inv).toMatchObject({ status: "DRAFT", total_paisa: 1000 });
    await expect(adjustStock(doctor, batch, "DAMAGED", 2, "broken")).rejects.toEqual(code("INVALID"));
    await adjustStock(doctor, batch, "DAMAGED", -2, "broken");
    await expect(adjustStock(p.actor, batch, "ADJUST", 5, "theft")).rejects.toEqual(code("FORBIDDEN"));
  });
});

describe("panchakarma", () => {
  it("prevents double use of rooms and respects the plan size", async () => {
    const ids = await withActor(doctor, async (q) => {
      const one = async (rows: Promise<{ id: string }[]>) => (await rows)[0]!.id;
      const therapy = await one(
        q`insert into therapies (name, duration_minutes) values ('Therapy A', 60) returning id`,
      );
      const room = await one(q`insert into therapy_resources (kind, name) values ('room', 'Room 1') returning id`);
      const [t1, t2] = [
        await one(q`insert into therapy_resources (kind, name) values ('therapist', 'T1') returning id`),
        await one(q`insert into therapy_resources (kind, name) values ('therapist', 'T2') returning id`),
      ];
      await q`insert into therapist_therapies values (${t1}, ${therapy}), (${t2}, ${therapy})`;
      return { therapy, room, t1, t2 };
    });
    const [a, b] = [await patient(), await patient()];
    const plan = (patientId: string) =>
      createPlan(doctor, { patientId, therapyId: ids.therapy, sessions: 1, validUntil: inDays(30), price: 500_000 });
    const [pa, pb] = [await plan(a.patientId), await plan(b.patientId)];
    const at = (planId: string, therapistId: string, time: string) =>
      scheduleSession(doctor, { planId, roomId: ids.room, therapistId, day: inDays(2), time });
    await at(pa, ids.t1, "10:00");
    await expect(at(pb, ids.t2, "10:30")).rejects.toEqual(code("BUSY"));
    await expect(at(pa, ids.t1, "14:00")).rejects.toEqual(code("PLAN_FULL"));
    await at(pb, ids.t2, "11:00");
  });
});

describe("memberships", () => {
  it("counts limited benefits and ignores a repeated click", async () => {
    await createPackage(doctor, {
      name_en: "Yearly",
      name_ne: "",
      terms_en: "",
      terms_ne: "",
      price_paisa: 100_000,
      months: 12,
      is_public: false,
      benefits: [{ name: "Sugar test", uses: 2 }],
    });
    const p = await patient();
    const [pkg] = await withActor(
      doctor,
      (q) => q<{ id: string }>`select id from health_packages where name_en = 'Yearly'`,
    );
    const id = await activate(doctor, p.patientId, pkg!.id);
    await expect(activate(doctor, p.patientId, pkg!.id)).rejects.toEqual(code("DUPLICATE"));
    const benefit = (await withActor(p.actor, (q) => memberships(q, p.patientId)))[0]!.benefits[0]!;
    const key = randomUUID();
    await redeem(doctor, id, benefit.id, key);
    await redeem(doctor, id, benefit.id, key);
    const race = await Promise.allSettled([
      redeem(doctor, id, benefit.id, randomUUID()),
      redeem(doctor, id, benefit.id, randomUUID()),
    ]);
    expect(race.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await withActor(p.actor, (q) => memberships(q, p.patientId)))[0]!.benefits[0]!.used).toBe(2);
  });
});

describe("documents", () => {
  it("checks real file content, stays private and is off by default", async () => {
    const p = await patient();
    const pdf = Buffer.from("%PDF-1.4 test");
    await expect(upload(p.actor, p.patientId, "a.pdf", pdf)).rejects.toEqual(code("DISABLED"));
    await withActor(
      doctor,
      (q) => q`insert into clinic_settings (key, value, is_public) values ('feature_documents', 'on', true)`,
    );
    await expect(upload(p.actor, p.patientId, "a.pdf", Buffer.from("<html>"))).rejects.toEqual(code("UNSUPPORTED"));
    await upload(p.actor, p.patientId, "../../etc/report.pdf", pdf);
    await expect(upload(p.actor, p.patientId, "b.pdf", pdf)).rejects.toEqual(code("DUPLICATE"));
    const [d] = await withActor(
      p.actor,
      (q) => q<{ id: string; filename: string; scan_status: string }>`select * from medical_documents`,
    );
    expect(d).toMatchObject({ scan_status: "UNSCANNED" });
    expect(d!.filename).not.toContain("/");
    expect((await download(doctor, d!.id)).data.equals(pdf)).toBe(true);
    await expect(download((await patient()).actor, d!.id)).rejects.toEqual(code("NOT_FOUND"));
  });
});

describe("email outbox", () => {
  const drain = async () => {
    while ((await flushOutbox(100)).claimed);
  };
  const outbox = (userId: string) =>
    withActor(
      SYSTEM,
      (q) =>
        q<{
          status: string;
          attempts: number;
          last_error: string | null;
        }>`select * from outbox where user_id = ${userId} order by id`,
    );

  it("sends each message once across parallel workers and never names medical details", async () => {
    send.mockResolvedValue({ data: { id: "x" }, error: null });
    await drain();
    send.mockClear();
    const p = await patient();
    await release(doctor, await consult(p.patientId));
    await Promise.all([flushOutbox(), flushOutbox(), flushOutbox()]);
    expect(send).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(send.mock.calls[0])).not.toMatch(/Medicine A|Shared words|Cough/);
    expect((await outbox(p.actor.userId))[0]!.status).toBe("SENT");
  });

  it("retries failures later", async () => {
    const p = await patient();
    await book(p.actor, booking(p.patientId, await slot(10)));
    send.mockResolvedValue({ data: null, error: { name: "rate_limit_exceeded" } });
    await flushOutbox();
    expect((await outbox(p.actor.userId))[0]).toMatchObject({
      status: "PENDING",
      attempts: 1,
      last_error: expect.stringContaining("rate_limit"),
    });
    send.mockClear();
    await flushOutbox();
    expect(send).not.toHaveBeenCalled();
  });

  it("queues each reminder once", async () => {
    const p = await patient();
    await book(p.actor, booking(p.patientId, await slot(1)));
    await queueReminders();
    await queueReminders();
    expect(await outbox(p.actor.userId)).toHaveLength(2);
  });
});

describe("safety rails", () => {
  it("limits repeated actions", async () => {
    const key = randomUUID();
    await limit(key, 2, 60);
    await limit(key, 2, 60);
    await expect(limit(key, 2, 60)).rejects.toEqual(code("RATE_LIMITED"));
  });

  it("builds reports from stored data for administrators only", async () => {
    const r = await report(doctor, { from: today(), to: today() });
    expect(r).toMatchObject({ patients: 5, completed: 5 });
    expect(r.received).toBe(0);
    await expect(report((await patient()).actor, { from: today(), to: today() })).rejects.toEqual(code("FORBIDDEN"));
  });
});
