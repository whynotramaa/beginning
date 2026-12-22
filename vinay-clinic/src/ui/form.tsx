"use client";

import {
  createContext,
  startTransition,
  useActionState,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { Check, CircleAlert, RefreshCw } from "runeicons-react";
import type { Result } from "@/lib/errors";
import { Button } from "./core";
import { toast } from "./toast";

type FormState = { pending: boolean; done: number };
const FormContext = createContext<FormState>({ pending: false, done: 0 });
export type Action = (prev: Result, data: FormData) => Promise<Result>;

export function ActionForm({
  action,
  reset,
  quiet,
  onDone,
  children,
  ...rest
}: Omit<ComponentProps<"form">, "action" | "onReset"> & {
  action: Action;
  reset?: boolean;
  quiet?: boolean;
  onDone?: () => void;
}) {
  const [state, run, pending] = useActionState(action, null);
  const [done, setDone] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  const after = useRef(onDone);
  after.current = onDone;

  useEffect(() => {
    if (!state?.ok) return;
    if (!quiet) toast(state.ok);
    if (reset) form.current?.reset();
    setDone((n) => n + 1);
    after.current?.();
  }, [state, quiet, reset]);

  return (
    <FormContext value={{ pending, done }}>
      <form
        ref={form}
        action={run}
        onSubmit={(e) => {
          e.preventDefault();
          if (pending) return;
          const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
          startTransition(() => run(data));
        }}
        {...rest}
      >
        {children}
        {state?.error && !pending && (
          <p role="alert" className="alert shake mt-2 w-full" data-tone="live">
            <CircleAlert size={18} />
            <span className="text-ink">{state.error}</span>
          </p>
        )}
      </form>
    </FormContext>
  );
}

function useFlash(done: number) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!done) return;
    setOn(true);
    const timer = setTimeout(() => setOn(false), 1400);
    return () => clearTimeout(timer);
  }, [done]);
  return on;
}

export function StateLabel({ pending, done, children }: { pending: boolean; done: boolean; children: ReactNode }) {
  return (
    <span className="swap">
      <span data-off={pending || done || undefined}>{children}</span>
      <span aria-hidden data-off={!pending || undefined}>
        <RefreshIcon />
      </span>
      <span aria-hidden data-off={pending || !done || undefined}>
        <Check size={18} />
      </span>
    </span>
  );
}
const RefreshIcon = () => (
  <span className="animate-spin">
    <RefreshCw size={16} />
  </span>
);

export function Submit({ children, disabled, ...rest }: ComponentProps<typeof Button>) {
  const { pending, done } = useContext(FormContext);
  return (
    <Button type="submit" variant="primary" disabled={pending || disabled} aria-busy={pending} {...rest}>
      <StateLabel pending={pending} done={useFlash(done)}>
        {children}
      </StateLabel>
    </Button>
  );
}

export function HoldSubmit({
  children,
  hint,
  variant = "danger",
  ...rest
}: ComponentProps<typeof Button> & { hint: string }) {
  const { pending } = useContext(FormContext);
  const [held, setHeld] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const button = useRef<HTMLButtonElement>(null);
  const start = () => {
    if (held || pending) return;
    setHeld(true);
    timer.current = setTimeout(() => {
      setHeld(false);
      navigator.vibrate?.(12);
      button.current?.form?.requestSubmit(button.current);
    }, 900);
  };
  const stop = () => {
    clearTimeout(timer.current);
    setHeld(false);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  const key = (e: React.KeyboardEvent) => e.key === "Enter" || e.key === " ";
  return (
    <Button
      ref={button}
      type="submit"
      variant={variant}
      className="hold"
      data-held={held || undefined}
      disabled={pending}
      title={hint}
      aria-description={hint}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (key(e)) {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={(e) => {
        if (key(e)) stop();
      }}
      onClick={(e) => {
        if (e.detail > 0) e.preventDefault();
      }}
      {...rest}
    >
      <span className="swap">
        <span data-off={held || undefined}>{children}</span>
        <span aria-hidden data-off={!held || undefined}>
          {hint}
        </span>
      </span>
    </Button>
  );
}

type Shared = { label: ReactNode; hint?: ReactNode; wide?: boolean };
const Wrap = ({ id, label, hint, wide, children }: Shared & { id: string; children: ReactNode }) => (
  <div className={`field ${wide ? "col-span-full" : ""}`}>
    <label htmlFor={id}>{label}</label>
    {children}
    {hint && (
      <p id={`${id}-h`} className="hint">
        {hint}
      </p>
    )}
  </div>
);

export function Field({ label, hint, wide, ...rest }: ComponentProps<"input"> & Shared) {
  const id = useId();
  return (
    <Wrap {...{ id, label, hint, wide }}>
      <input id={id} className="input" aria-describedby={hint ? `${id}-h` : undefined} {...rest} />
    </Wrap>
  );
}
export function Area({ label, hint, wide = true, ...rest }: ComponentProps<"textarea"> & Shared) {
  const id = useId();
  return (
    <Wrap {...{ id, label, hint, wide }}>
      <textarea id={id} className="input" maxLength={4000} aria-describedby={hint ? `${id}-h` : undefined} {...rest} />
    </Wrap>
  );
}
export function Select({
  label,
  hint,
  wide,
  options,
  ...rest
}: ComponentProps<"select"> & Shared & { options: readonly (readonly [string, ReactNode])[] }) {
  const id = useId();
  return (
    <Wrap {...{ id, label, hint, wide }}>
      <select id={id} className="input" {...rest}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </Wrap>
  );
}
export const Tick = ({ label, ...rest }: Omit<ComponentProps<"input">, "type"> & { label: ReactNode }) => (
  <label className="flex min-h-(--control) items-center gap-2.5 sm:col-span-full">
    <input type="checkbox" className="tick" {...rest} />
    <span>{label}</span>
  </label>
);
export const Hidden = (values: Record<string, string | number | null | undefined>) => (
  <>
    {Object.entries(values).map(([k, v]) => (
      <input key={k} type="hidden" name={k} value={v ?? ""} />
    ))}
  </>
);

export function RequestKey() {
  const { done } = useContext(FormContext);
  const [key, setKey] = useState("");
  useEffect(() => setKey(crypto.randomUUID()), [done]);
  return <input type="hidden" name="request_key" value={key} />;
}
