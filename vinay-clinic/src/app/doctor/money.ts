"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { staffAction, text } from "@/lib/action";
import { createInvoice, issueInvoice, recordPayment, voidInvoice } from "@/lib/clinic/billing";
import { activate, cancelMembership, createPackage, redeem } from "@/lib/clinic/memberships";
import { withActor } from "@/lib/db";
import { rupees } from "@/lib/fields";
import { AppError } from "@/lib/errors";
import { publish } from "@/lib/public";

const id = z.uuid();

export const newInvoice = staffAction(async (actor, data) => {
  const quantities = data.getAll("quantity"),
    prices = data.getAll("price");
  const lines = data.getAll("description").map((d, i) => ({
    description: z.string().trim().min(1).max(200).parse(d),
    quantity: z.coerce.number().int().min(1).max(1000).parse(quantities[i]),
    unit_paisa: rupees.parse(prices[i]),
  }));
  redirect(
    `/doctor/billing/${await createInvoice(actor, id.parse(data.get("patient")), lines, rupees.parse(text(data, "discount") || "0"))}`,
  );
});

export const issue = staffAction(async (actor, data) => issueInvoice(actor, id.parse(data.get("id"))));
export const voidBill = staffAction(async (actor, data) =>
  voidInvoice(actor, id.parse(data.get("id")), text(data, "reason")),
);

export const pay = staffAction(async (actor, data) => {
  await recordPayment(actor, id.parse(data.get("id")), {
    kind: data.get("kind") === "REFUND" ? "REFUND" : "PAYMENT",
    amount: rupees.parse(data.get("amount")),
    method: z.enum(["cash", "bank", "digital"]).parse(data.get("method")),
    note: text(data, "note").slice(0, 200),
    requestKey: id.parse(data.get("request_key")),
  });
  return "Recorded";
});

const words = z.string().trim().max(1000).default("");
const healthPackage = z.object({
  name_en: words.pipe(z.string().min(2)),
  name_ne: words,
  terms_en: words,
  terms_ne: words,
  price: rupees,
  months: z.coerce.number().int().min(1).max(60),
});

export const addPackage = staffAction(async (actor, data) => {
  const { price, ...p } = healthPackage.parse(Object.fromEntries(data));
  const uses = data.getAll("benefit_uses");
  const benefits = data
    .getAll("benefit")
    .map((name, i) => ({
      name: String(name).trim().slice(0, 200),
      uses: uses[i] ? z.coerce.number().int().min(1).parse(uses[i]) : null,
    }))
    .filter((b) => b.name);
  if (!benefits.length) throw new AppError("INVALID", "Add at least one benefit.");
  await createPackage(actor, { ...p, price_paisa: price, is_public: data.get("is_public") === "on", benefits });
  publish();
});

export const showPackage = staffAction(async (actor, data) => {
  await withActor(
    actor,
    (q) =>
      q`update health_packages set active = ${data.get("active") === "on"}, is_public = ${data.get("is_public") === "on"} where id = ${id.parse(data.get("id"))}`,
  );
  publish();
});

export const startPackage = staffAction(async (actor, data) => {
  await activate(actor, id.parse(data.get("patient")), id.parse(data.get("package")));
  return "Package started and billed";
});

export const redeemBenefit = staffAction(async (actor, data) =>
  redeem(actor, id.parse(data.get("membership")), id.parse(data.get("benefit")), id.parse(data.get("request_key"))),
);
export const stopPackage = staffAction(async (actor, data) => cancelMembership(actor, id.parse(data.get("id"))));
