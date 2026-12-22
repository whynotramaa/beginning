import { z } from "zod";

const text = (max = 4000) => z.string().trim().max(max).default("");
const num = (min: number, max: number) => z.number().min(min).max(max).nullable().default(null);

export const FORMULATIONS = [
  "Churna",
  "Vati",
  "Gutika",
  "Asava",
  "Arishta",
  "Kwatha",
  "Taila",
  "Ghrita",
  "Other",
] as const;
export const TIMES = ["morning", "noon", "evening", "night"] as const;
export const MEALS = ["not_specified", "before", "after", "with", "empty", "other"] as const;

export const itemSchema = z.object({
  name: text(200),
  formulation: z.enum(FORMULATIONS).default("Other"),
  strength: text(100),
  dose: text(50),
  dose_unit: text(50),
  route: text(100),
  frequency: text(100),
  times: z.array(z.enum(TIMES)).default([]),
  exact_time: text(50),
  meal: z.enum(MEALS).default("not_specified"),
  anupana: text(200),
  days: num(1, 365),
  quantity: text(50),
  instructions: text(500),
});
export type Item = z.infer<typeof itemSchema>;

export const chartSchema = z.object({
  complaint: text(),
  symptoms: text(),
  duration: text(200),
  history: text(),
  vitals: z
    .object({
      systolic: num(40, 300),
      diastolic: num(20, 200),
      pulse: num(20, 300),
      temperature_c: num(25, 45),
      weight_kg: num(0.3, 400),
      height_cm: num(20, 260),
      spo2: num(30, 100),
      respiration: num(4, 100),
      glucose_mg_dl: num(10, 1500),
      note: text(500),
    })
    .prefault({}),
  ayurveda: z
    .object({
      prakriti: text(200),
      vikriti: text(200),
      agni: text(200),
      nadi: text(200),
      digestion: text(200),
      appetite: text(200),
      sleep: text(200),
      bowel: text(200),
      observations: text(),
    })
    .prefault({}),
  findings: text(),
  provisional: text(1000),
  confirmed: text(1000),
  objectives: text(1000),
  items: z.array(itemSchema).max(30).default([]),
  shared: z
    .object({ symptoms: text(), assessment: text(), explanation: text(), diet: text(), lifestyle: text() })
    .prefault({}),
  follow_up: z
    .object({
      due_on: z.union([z.literal(""), z.iso.date()]).default(""),
      note: text(1000),
      urgent: z.boolean().default(false),
    })
    .prefault({}),
});
export type Chart = z.infer<typeof chartSchema>;
export const emptyChart = () => chartSchema.parse({});
export const emptyItem = () => itemSchema.parse({});

export function finalizeProblems(c: Chart): string[] {
  const out: string[] = [];
  if (!c.complaint) out.push("Record the chief complaint.");
  c.items.forEach((i, n) => {
    const name = i.name || `Medicine ${n + 1}`;
    if (!i.name) out.push(`Medicine ${n + 1} needs a name.`);
    if (!i.dose || !i.dose_unit) out.push(`${name} needs a dose and a unit.`);
    if (!i.frequency && !i.times.length && !i.exact_time) out.push(`${name} needs a frequency or a time of day.`);
    if (!i.days) out.push(`${name} needs a number of days.`);
    if (i.meal === "other" && !i.instructions) out.push(`${name}: describe the meal instruction.`);
  });
  return out;
}

export type Released = Chart["shared"] & { items: Item[]; follow_up: Chart["follow_up"] };
export const toReleased = (c: Chart): Released => ({ ...c.shared, items: c.items, follow_up: c.follow_up });
