import { createHash } from "node:crypto";
import sharp from "sharp";
import { withActor, type Actor, type Q } from "../db";
import { AppError } from "../errors";
import { assertDoctor, assertPatient, audit } from "./common";
import { flags } from "./features";

export const MAX_BYTES = 4 * 1024 * 1024;
export type Document = {
  id: string;
  patient_id: string;
  filename: string;
  content_type: string;
  bytes: number;
  scan_status: string;
  status: string;
  created_at: Date;
};

function sniff(b: Buffer) {
  if (b.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  if (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  throw new AppError("UNSUPPORTED", "Only PDF, JPEG and PNG files can be uploaded.");
}

async function clean(input: Buffer, type: string) {
  if (type === "application/pdf") return input;
  try {
    const image = sharp(input, { limitInputPixels: 50_000_000 }).rotate();
    return await (type === "image/png" ? image.png() : image.jpeg({ quality: 88 })).toBuffer();
  } catch {
    throw new AppError("UNSUPPORTED", "That image is damaged and could not be read.");
  }
}

export async function upload(actor: Actor, patientId: string, name: string, input: Buffer) {
  if (!input.length || input.length > MAX_BYTES) throw new AppError("TOO_LARGE", "The file must be smaller than 4 MB.");
  await withActor(actor, async (q) => {
    if (!(await flags(q)).documents) throw new AppError("DISABLED", "Report uploads are switched off.");
    await assertPatient(q, actor, patientId);
  });
  const type = sniff(input);
  const data = await clean(input, type);
  if (data.length > MAX_BYTES) throw new AppError("TOO_LARGE", "The file must be smaller than 4 MB.");
  const filename =
    name
      .replace(/[^\p{L}\p{M}\p{N} ._()-]/gu, "_")
      .slice(-120)
      .trim() || "report";
  const hash = createHash("sha256").update(data).digest("hex");
  await withActor(actor, async (q) => {
    const [count] = await q<{
      n: number;
    }>`select count(*)::int n from medical_documents where patient_id = ${patientId} and status <> 'WITHDRAWN'`;
    if (count!.n >= 50) throw new AppError("TOO_MANY", "This patient already has 50 reports.");
    if ((await q`select 1 from medical_documents where patient_id = ${patientId} and sha256 = ${hash}`).length) {
      throw new AppError("DUPLICATE", "This file was already uploaded.");
    }
    const [d] = await q<{
      id: string;
    }>`insert into medical_documents (patient_id, uploaded_by, filename, content_type, bytes, sha256, data, scan_status)
      values (${patientId}, ${actor.userId}, ${filename}, ${type}, ${data.length}, ${hash}, ${data}, ${type === "application/pdf" ? "UNSCANNED" : "REENCODED"}) returning id`;
    await audit(q, actor, "document.upload", "document", d!.id);
  });
}

export const documents = (
  q: Q,
  patientId: string,
) => q<Document>`select id, patient_id, filename, content_type, bytes, scan_status, status, created_at
  from medical_documents where patient_id = ${patientId} and status <> 'WITHDRAWN' order by created_at desc`;

export const download = (actor: Actor, id: string) =>
  withActor(actor, async (q) => {
    const [d] = await q<
      Document & { data: Buffer }
    >`select * from medical_documents where id = ${id} and status <> 'WITHDRAWN'`;
    if (!d) throw new AppError("NOT_FOUND", "We could not find that file.");
    await audit(q, actor, "document.download", "document", id);
    return d;
  });

export const setDocumentStatus = (actor: Actor, id: string, status: "ACCEPTED" | "WITHDRAWN") =>
  withActor(actor, async (q) => {
    if (status === "ACCEPTED") assertDoctor(actor);
    const done =
      await q`update medical_documents set status = ${status} where id = ${id} and status = 'RECEIVED' returning id`;
    if (!done.length)
      throw new AppError("INVALID_STATE", "The clinic has already accepted this file, so it stays in the record.");
    await audit(q, actor, `document.${status.toLowerCase()}`, "document", id);
  });
