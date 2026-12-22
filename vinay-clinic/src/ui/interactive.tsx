"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Check, Copy, X } from "runeicons-react";
import { Button } from "./core";

export function Digits({ value }: { value: string | number }) {
  return (
    <span className="digits num" role="text" aria-label={String(value)}>
      {[...String(value)].map((c, i, all) =>
        /\d/.test(c) ? (
          <span key={all.length - i} aria-hidden>
            <i style={{ "--d": c } as React.CSSProperties}>
              {"0123456789".split("").map((n) => (
                <b key={n}>{n}</b>
              ))}
            </i>
          </span>
        ) : (
          <span key={all.length - i} aria-hidden>
            {c}
          </span>
        ),
      )}
    </span>
  );
}

export function NavLink({ href, exact, ...rest }: ComponentProps<typeof Link> & { href: string; exact?: boolean }) {
  const path = usePathname();
  const here = exact ? path === href : path === href || path.startsWith(`${href}/`);
  return <Link href={href} aria-current={here ? "page" : undefined} {...rest} />;
}

const SheetContext = createContext<() => void>(() => {});
export const useCloseSheet = () => useContext(SheetContext);

export function Sheet({
  trigger,
  title,
  close,
  children,
  ...button
}: Omit<ComponentProps<typeof Button>, "title"> & { trigger: ReactNode; title: string; close: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const id = title.replace(/\W+/g, "-");
  const path = usePathname();
  useEffect(() => ref.current?.close(), [path]);
  return (
    <>
      <Button
        aria-haspopup="dialog"
        {...button}
        onClick={() => {
          setOpen(true);
          ref.current?.showModal();
        }}
      >
        {trigger}
      </Button>
      <dialog
        ref={ref}
        className="sheet"
        aria-labelledby={id}
        onClose={() => setOpen(false)}
        onClick={(e) => {
          if (e.target === ref.current) ref.current.close();
        }}
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 id={id} className="text-heading">
            {title}
          </h2>
          <Button variant="ghost" icon className="bleed-end" aria-label={close} onClick={() => ref.current?.close()}>
            <X size={18} />
          </Button>
        </div>
        <SheetContext value={() => ref.current?.close()}>{open && children}</SheetContext>
      </dialog>
    </>
  );
}

export function CopyButton({ text, label, copied }: { text: string; label: string; copied: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!on) return;
    const timer = setTimeout(() => setOn(false), 1600);
    return () => clearTimeout(timer);
  }, [on]);
  return (
    <Button
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setOn(true);
      }}
    >
      <span className="swap">
        <span data-off={on || undefined}>
          <Copy size={16} />
          {label}
        </span>
        <span data-off={!on || undefined}>
          <Check size={16} />
          {copied}
        </span>
      </span>
    </Button>
  );
}

export function Menu({
  label,
  children,
  className = "",
}: {
  label: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const path = usePathname();
  useEffect(() => {
    const el = ref.current!;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !el.contains(e.target as Node)) el.open = false;
    };
    addEventListener("pointerdown", close);
    addEventListener("keydown", close);
    return () => {
      removeEventListener("pointerdown", close);
      removeEventListener("keydown", close);
    };
  }, []);
  useEffect(() => {
    ref.current!.open = false;
  }, [path]);
  return (
    <details ref={ref} className={`menu ${className}`}>
      <summary>{label}</summary>
      <div>{children}</div>
    </details>
  );
}

export function Live({ every }: { every: number }) {
  const router = useRouter();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const beat = () => {
      timer = setTimeout(() => {
        if (!document.hidden) router.refresh();
        beat();
      }, every);
    };
    const wake = () => {
      if (!document.hidden) router.refresh();
    };
    beat();
    document.addEventListener("visibilitychange", wake);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [every, router]);
  return null;
}

export const PrintButton = (props: ComponentProps<typeof Button>) => (
  <Button variant="primary" onClick={() => print()} {...props} />
);

export function Burst() {
  return (
    <span className="burst pointer-events-none absolute inset-0" aria-hidden>
      {Array.from({ length: 10 }, (_, i) => (
        <i key={i} style={{ "--a": `${i * 36}deg` } as React.CSSProperties} />
      ))}
    </span>
  );
}
