import { refresh } from "next/cache";
import { after } from "next/server";
import { flushOutbox } from "./clinic/outbox";
import { AppError, run, type Result } from "./errors";
import { requireStaff, requireUser } from "./session";

type Handler<A> = (actor: A, data: FormData) => Promise<string | void>;
type StaffActor = Awaited<ReturnType<typeof requireStaff>>["actor"];

const action =
  <A>(actor: () => Promise<A>, handle: Handler<A>) =>
  (_: Result, data: FormData): Promise<Result> =>
    run(async () => {
      const who = await actor();
      after(() => flushOutbox());
      const done = await handle(who, data);
      refresh();
      return done;
    });

export const staffAction = (handle: Handler<StaffActor>) => action(async () => (await requireStaff()).actor, handle);
export const patientAction = (handle: Handler<{ userId: string }>) =>
  action(async () => {
    const s = await requireUser();
    if (s.staff) throw new AppError("FORBIDDEN", "Use the doctor workspace for this.");
    return { userId: s.user.id };
  }, handle);

export const text = (data: FormData, name: string) => String(data.get(name) ?? "").trim();
