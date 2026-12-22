import type { Item } from "@/lib/clinic/chart";
import type { Messages } from "@/messages/en";

export const mealText = (i: Item, t: Messages["medicine"]) => (i.meal === "other" ? t.mealOther : t[i.meal]);
export const timesText = (i: Item, t: Messages["medicine"]) =>
  [i.times.map((x) => t[x]).join(", "), i.exact_time, i.frequency].filter(Boolean).join(" · ");
export const doseText = (i: Item) => `${i.dose} ${i.dose_unit}`;
