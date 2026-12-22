import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Avatar as Portrait } from "inkfolk/react";

type Variant = "primary" | "accent" | "soft" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";
export type Tone = "good" | "warn" | "live" | "accent";

export const Button = ({
  variant = "soft",
  size = "md",
  icon,
  className = "",
  ...rest
}: ComponentProps<"button"> & { variant?: Variant; size?: Size; icon?: boolean }) => (
  <button
    type="button"
    className={`btn ${className}`}
    data-variant={variant}
    data-size={size}
    data-icon={icon || undefined}
    {...rest}
  />
);

export const ButtonLink = ({
  variant = "soft",
  size = "md",
  icon,
  className = "",
  ...rest
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size; icon?: boolean }) => (
  <Link
    className={`btn ${className}`}
    data-variant={variant}
    data-size={size}
    data-icon={icon || undefined}
    {...rest}
  />
);

export const Badge = ({ tone, children }: { tone?: Tone; children: ReactNode }) => (
  <span className="badge" data-tone={tone}>
    {children}
  </span>
);

export const Alert = ({
  tone,
  icon,
  title,
  action,
  children,
}: {
  tone?: Tone;
  icon?: ReactNode;
  title: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
}) => (
  <div
    className={`alert ${action ? "flex-wrap items-center" : ""}`}
    data-tone={tone}
    role={tone === "live" ? "alert" : undefined}
  >
    {icon && <span className="pt-0.5">{icon}</span>}
    <div className="min-w-0 flex-1">
      <p className="font-medium">{title}</p>
      {children && <div className="text-ink2">{children}</div>}
    </div>
    {action}
  </div>
);

export const Avatar = ({ seed, size = 36 }: { seed: string; size?: number }) => (
  <Portrait seed={seed} variant="folk" size={size} motion={false} alt="" className="shrink-0 rounded-full" />
);

export const Page = ({
  title,
  lead,
  action,
  children,
}: {
  title: ReactNode;
  lead?: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
}) => (
  <div className="grid gap-6">
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-title">{title}</h1>
        {lead && <p className="mt-1 text-ink2">{lead}</p>}
      </div>
      {action && <div className="flex flex-wrap gap-2 no-print">{action}</div>}
    </header>
    {children}
  </div>
);

export const Card = ({
  title,
  action,
  children,
  className = "",
  ...rest
}: Omit<ComponentProps<"section">, "title"> & { title?: ReactNode; action?: ReactNode }) => (
  <section className={`card ${className}`} {...rest}>
    {title && (
      <div className="card-head mb-4 flex min-h-(--control-sm) flex-wrap items-center justify-between gap-3">
        <h2 className="text-heading">{title}</h2>
        {action}
      </div>
    )}
    {children}
  </section>
);

export const Empty = ({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) => (
  <div className="grid justify-items-center gap-1 px-4 py-6 text-center">
    <p className="font-medium">{title}</p>
    {children && <p className="max-w-sm text-ink2">{children}</p>}
    {action && <div className="mt-3">{action}</div>}
  </div>
);

export const Facts = ({ items }: { items: [ReactNode, ReactNode][] }) => (
  <dl className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-x-6 gap-y-4">
    {items.map(([k, v], i) => (
      <div key={i}>
        <dt className="text-label text-ink3">{k}</dt>
        <dd className="whitespace-pre-line">{v}</dd>
      </div>
    ))}
  </dl>
);

export const Stat = ({ label, value, unit }: { label: string; value: ReactNode; unit?: string }) => (
  <div className="card">
    <p className="text-label text-ink3">{label}</p>
    <p className="num mt-1 text-title font-medium">
      {value}
      {unit && <span className="ml-1 text-body font-medium text-ink3">{unit}</span>}
    </p>
  </div>
);
