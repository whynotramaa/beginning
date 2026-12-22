import { z } from "zod";
import { toPaisa } from "./format";

export const rupees = z.string().transform((value, ctx) => {
  const paisa = toPaisa(value);
  if (Number.isNaN(paisa)) ctx.addIssue({ code: "custom", message: "enter rupees, for example 500 or 500.50" });
  return paisa;
});

export const optionalId = z
  .union([z.literal(""), z.uuid()])
  .default("")
  .transform((v) => v || null);
