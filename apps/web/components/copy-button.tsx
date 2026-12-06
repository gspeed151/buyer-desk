"use client";
import { useState } from "react";
export function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="rounded-md border border-zinc-300 px-3 py-1 text-sm dark:border-zinc-700"
      onClick={async () => { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); }}>
      {done ? "Copied" : "Copy to clipboard"}
    </button>
  );
}
