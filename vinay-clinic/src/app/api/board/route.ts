import { publicBoard } from "@/lib/clinic/queue";

export const GET = async () =>
  Response.json(await publicBoard(), {
    headers: { "Cache-Control": "public, max-age=2, s-maxage=4, stale-while-revalidate=10" },
  });
