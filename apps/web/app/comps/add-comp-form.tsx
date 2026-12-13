"use client";
import { useActionState } from "react";
import { saveCompAction, type SaveCompResult } from "./actions";

const input = "w-full rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900";
const label = "block text-xs font-medium text-zinc-600 dark:text-zinc-400";

export function AddCompForm({ year, make, model, sources, zip }: { year: number; make: string; model: string; sources: string[]; zip: string }) {
  const [state, action, pending] = useActionState<SaveCompResult | null, FormData>(saveCompAction, null);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" autoComplete="off">
      <div><label className={label} htmlFor="c-source">Where you saw it</label>
        <select id="c-source" name="source" className={input} defaultValue={sources[0]}>{sources.map((s) => <option key={s}>{s}</option>)}<option>Other</option></select></div>
      <div><label className={label} htmlFor="c-year">Year</label><input id="c-year" name="year" className={input} inputMode="numeric" defaultValue={year} /></div>
      <div><label className={label} htmlFor="c-make">Make</label><input id="c-make" name="make" className={input} defaultValue={make} /></div>
      <div><label className={label} htmlFor="c-model">Model</label><input id="c-model" name="model" className={input} defaultValue={model} /></div>
      <div><label className={label} htmlFor="c-trim">Trim</label><input id="c-trim" name="trim" className={input} /></div>
      <div><label className={label} htmlFor="c-miles">Miles</label><input id="c-miles" name="miles" className={input} inputMode="numeric" /></div>
      <div><label className={label} htmlFor="c-price">Asking price $</label><input id="c-price" name="price" className={input} inputMode="numeric" /></div>
      <div><label className={label} htmlFor="c-zip">ZIP</label><input id="c-zip" name="zip" className={input} inputMode="numeric" maxLength={5} placeholder={zip} /></div>
      <div className="sm:col-span-2"><label className={label} htmlFor="c-url">Link to the listing</label><input id="c-url" name="url" type="url" className={input} placeholder="https://" /></div>
      <div className="sm:col-span-2"><label className={label} htmlFor="c-notes">Notes about the car (no seller names or phone numbers)</label><input id="c-notes" name="notes" className={input} maxLength={300} /></div>
      <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-4">
        <button disabled={pending} className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900">{pending ? "Saving..." : "Save comp"}</button>
        {state && <span role="status" className={`text-sm ${state.ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}`}>{state.message}</span>}
      </div>
    </form>
  );
}
