import { timingSafeEqual } from "node:crypto";
import { flushOutbox, queueReminders } from "@/lib/clinic/outbox";

export async function GET(request: Request) {
  const expected = Buffer.from(`Bearer ${process.env.CRON_SECRET}`);
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  if (!process.env.CRON_SECRET || given.length !== expected.length || !timingSafeEqual(given, expected))
    return new Response(null, { status: 401 });
  const reminders = await queueReminders();
  return Response.json({ reminders, ...(await flushOutbox(100)) });
}
