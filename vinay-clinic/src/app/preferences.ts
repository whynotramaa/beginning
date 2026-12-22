"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";

const YEAR = 60 * 60 * 24 * 365;
const save = async (name: string, value: string) => {
  (await cookies()).set(name, value, {
    maxAge: YEAR,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
  refresh();
};
export const setLanguage = async (data: FormData) => save("lang", data.get("lang") === "ne" ? "ne" : "en");
export const toggleTheme = async () =>
  save("theme", (await cookies()).get("theme")?.value === "lights" ? "day" : "lights");
export const choosePatient = async (data: FormData) => save("patient", String(data.get("patient")).slice(0, 36));
