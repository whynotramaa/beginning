import { z } from "zod";
import { download } from "@/lib/clinic/documents";
import { AppError } from "@/lib/errors";
import { session } from "@/lib/session";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await session();
  const id = z.uuid().safeParse((await params).id);
  if (!s) return new Response(null, { status: 401 });
  if (!id.success) return new Response(null, { status: 404 });
  try {
    const doc = await download(
      { userId: s.user.id, doctor: s.roles.includes("DOCTOR") && Boolean(s.user.twoFactorEnabled) },
      id.data,
    );
    return new Response(new Uint8Array(doc.data), {
      headers: {
        "Content-Type": doc.content_type,
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(doc.filename)}`,
        "Cache-Control": "private, no-store",
        "Content-Security-Policy": "sandbox; default-src 'none'",
      },
    });
  } catch (e) {
    if (e instanceof AppError) return new Response(null, { status: 404 });
    throw e;
  }
}
