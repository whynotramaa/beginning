import { freeSlots } from "@/lib/clinic/booking";
import { errorMessage } from "@/lib/errors";
import { session } from "@/lib/session";

export async function GET(request: Request) {
  const s = await session();
  if (!s) return new Response(null, { status: 401 });
  const query = new URL(request.url).searchParams;
  try {
    const slots = await freeSlots(query.get("day") ?? "", query.get("service") ?? "", { staff: s.staff });
    return Response.json(slots, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return Response.json({ error: await errorMessage(e) }, { status: 400 });
  }
}
