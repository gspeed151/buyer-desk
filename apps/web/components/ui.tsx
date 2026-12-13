import Link from "next/link";
import { formatPacific } from "@bd/core";
import type { ReactNode } from "react";

export function PageHeader({ title, lead, children }: { title: string; lead?: string; children?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {lead && <p className="mt-1 max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">{lead}</p>}
      </div>
      {children}
    </header>
  );
}

export function Card({ title, children, className = "", right }: { title?: string; children: ReactNode; className?: string; right?: ReactNode }) {
  return (
    <section className={`card rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 ${className}`}>
      {(title || right) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">{title}</h2>}
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

const TONES = {
  red: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  amber: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300",
  green: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  blue: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  gray: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  violet: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300",
} as const;
export type Tone = keyof typeof TONES;

export function Badge({ tone = "gray", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${TONES[tone]}`}>{children}</span>;
}

export const SeverityBadge = ({ s }: { s: string }) => (
  <Badge tone={s === "RED" ? "red" : s === "AMBER" ? "amber" : "blue"}>{s}</Badge>
);

export const StatusBadge = ({ s }: { s: string }) => (
  <Badge tone={s === "verified" ? "green" : s === "partial" ? "amber" : "gray"}>{s}</Badge>
);

export function NotStarted({ title, phase, children, href }: { title: string; phase: string; children?: ReactNode; href?: string }) {
  return (
    <div className="card rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-900/40">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-medium">{title}</h3>
        <Badge tone="gray">Not started</Badge>
        <Badge tone="violet">{phase}</Badge>
      </div>
      {children && <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{children}</p>}
      {href && <Link href={href} className="mt-2 inline-block text-sm text-sky-700 underline dark:text-sky-400">See Connections</Link>}
    </div>
  );
}

/** "Updated 2:15 PM" plus a stale or off badge, for any card fed by an outside source. */
export function Updated({ at, stale, enabled = true, failures = 0 }: { at: string | null; stale?: boolean; enabled?: boolean; failures?: number }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1 text-xs text-zinc-500">
      {!enabled ? <Badge tone="gray">Feed off</Badge> : at ? <>Updated {formatPacific(at)}</> : <Badge tone="gray">Waiting for the first pull</Badge>}
      {enabled && stale && at && <Badge tone="amber">Stale</Badge>}
      {enabled && failures >= 3 && <Badge tone="red">Failing</Badge>}
    </span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-zinc-500 dark:text-zinc-400">{children}</p>;
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-zinc-500 dark:text-zinc-400">{label}</div>
      <div className="mt-1 text-4xl font-semibold tabular-nums">{value}</div>
      {sub && <div className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{sub}</div>}
    </div>
  );
}

export function TableWrap({ children }: { children: ReactNode }) {
  return <div className="-mx-2 overflow-x-auto">{children}</div>;
}
