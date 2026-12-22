import { redirect } from "next/navigation";
import { session } from "@/lib/session";

export async function GET() {
  const s = await session();
  redirect(!s ? "/login" : s.staff ? "/doctor" : "/patient");
}
