"use client";
export function PrintButton({ label = "Print" }: { label?: string }) {
  return <button type="button" onClick={() => window.print()} className="no-print rounded-md border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700">{label}</button>;
}
