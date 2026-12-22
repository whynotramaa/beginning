import { ZodError } from "zod";
import { unstable_rethrow } from "next/navigation";

export class AppError extends Error {
  constructor(public code: string, message: string) { super(message); }
}

export type Result = { ok?: string; error?: string } | null;

export function errorMessage(e: unknown): string {
  if (e instanceof AppError) return e.message;
  if (e instanceof ZodError) {
    const issue = e.issues[0];
    return issue ? `${issue.path.join(" ") || "Form"}: ${issue.message}` : "Please check the form.";
  }
  const code = (e as { code?: string })?.code;
  if (code === "22P02" || code === "22007" || code === "22008") return "That link or value is not valid.";
  console.error(e);
  return "Something went wrong and nothing was saved. Please try again.";
}

export async function run(fn: () => Promise<string | void>): Promise<Result> {
  try {
    return { ok: (await fn()) || "Saved" };
  } catch (e) {
    unstable_rethrow(e);
    return { error: errorMessage(e) };
  }
}
