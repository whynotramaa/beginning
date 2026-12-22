import { z } from "zod";
import { limit } from "@/lib/clinic/common";
import { MAX_BYTES, upload } from "@/lib/clinic/documents";
import { AppError, errorMessage } from "@/lib/errors";
import { session } from "@/lib/session";

export async function POST(request: Request) {
  const s = await session();
  if (!s) return new Response(null, { status: 401 });
  if (request.headers.get("origin") !== new URL(process.env.BETTER_AUTH_URL!).origin)
    return new Response(null, { status: 403 });
  try {
    if (Number(request.headers.get("content-length") ?? Infinity) > MAX_BYTES + 64_000)
      throw new AppError("TOO_LARGE", "The file must be smaller than 4 MB.");
    await limit(`upload:${s.user.id}`, 20, 3600);
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new AppError("INVALID", "Choose a file.");
    const doctor = s.roles.includes("DOCTOR") && Boolean(s.user.twoFactorEnabled);
    await upload(
      { userId: s.user.id, doctor },
      z.uuid().parse(form.get("patient")),
      file.name,
      Buffer.from(await file.arrayBuffer()),
    );
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: await errorMessage(e) }, { status: 400 });
  }
}
