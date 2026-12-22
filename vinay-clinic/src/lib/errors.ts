import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";
import { neErrors } from "@/messages/ne-errors";
import { i18n } from "./i18n";

export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export type Result = { ok?: string; error?: string } | null;

function explain(e: unknown): { code: string; message: string } {
  if (e instanceof AppError) return e;
  if (e instanceof ZodError) {
    const issue = e.issues[0];
    const field = issue?.path.join(" ").replaceAll("_", " ") || "the form";
    return {
      code: "FORM",
      message: issue?.code === "custom" ? `Please check ${field}: ${issue.message}` : `Please check ${field}.`,
    };
  }
  const { name, message, code, stack } = e as Error & { code?: string };
  if (["22P02", "22007", "22008"].includes(code ?? ""))
    return { code: "FORM", message: "That link or value is not valid." };
  console.error(name, code, code ? message.split("\n")[0] : stack);
  return { code: "UNKNOWN", message: "Something went wrong and nothing was saved. Please try again." };
}

export async function errorMessage(e: unknown): Promise<string> {
  const { code, message } = explain(e);
  return ((await i18n()).lang === "ne" && neErrors[code]) || message;
}

export async function run(fn: () => Promise<string | void>): Promise<Result> {
  try {
    const done = await fn();
    return { ok: done || ((await i18n()).lang === "ne" ? neErrors.SAVED! : "Saved") };
  } catch (e) {
    unstable_rethrow(e);
    return { error: await errorMessage(e) };
  }
}
