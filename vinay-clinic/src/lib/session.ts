import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth";
import { flags } from "./clinic/features";
import { profiles } from "./clinic/patients";
import { withActor, type Actor } from "./db";

const STAFF_HOURS = 12;

export const session = cache(async () => {
  const s = await auth().api.getSession({ headers: await headers() });
  if (!s) return null;
  const roles = s.user.role.split(",");
  const staff = roles.includes("DOCTOR") || roles.includes("SUPER_ADMIN");
  if (staff && Date.now() - s.session.createdAt.getTime() > STAFF_HOURS * 3_600_000) return null;
  return { user: s.user, staff, roles, token: s.session.token };
});

export const requireUser = cache(async () => (await session()) ?? redirect("/login"));

export const requirePatient = cache(async () => {
  const s = await requireUser();
  if (s.staff) redirect("/doctor");
  const actor: Actor & { userId: string } = { userId: s.user.id };
  const { people, features } = await withActor(actor, async (q) => ({
    people: await profiles(q, actor),
    features: await flags(q),
  }));
  if (!people.length) redirect("/welcome");
  const chosen = (await cookies()).get("patient")?.value;
  return { user: s.user, actor, people, features, active: people.find((p) => p.id === chosen) ?? people[0]! };
});

export const requireStaff = cache(async () => {
  const s = (await session()) ?? redirect("/login?as=doctor");
  if (!s.staff) redirect("/patient");
  if (!s.user.twoFactorEnabled) redirect("/setup-mfa");
  const actor = { userId: s.user.id, doctor: s.roles.includes("DOCTOR"), admin: s.roles.includes("SUPER_ADMIN") };
  return { user: s.user, actor, features: await withActor(actor, flags) };
});
