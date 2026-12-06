"use client";
import { useActionState } from "react";
import { saveSettingsGroup, resetSettingsGroup, type SaveResult } from "@/app/actions";

export function SettingsGroupForm({ group, json }: { group: string; json: string }) {
  const [state, action, pending] = useActionState<SaveResult | null, FormData>(saveSettingsGroup, null);
  return (
    <div>
      <form action={action}>
        <input type="hidden" name="group" value={group} />
        <label className="sr-only" htmlFor={`json-${group}`}>{group} settings</label>
        <textarea id={`json-${group}`} name="json" defaultValue={json} rows={Math.min(18, json.split("\n").length + 1)} spellCheck={false}
          className="w-full rounded-md border border-zinc-300 bg-zinc-50 p-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950" />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button disabled={pending} className="rounded-md bg-zinc-900 px-3 py-1.5 text-sm text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900">{pending ? "Saving" : "Save"}</button>
          {state && <span role="status" className={`text-sm ${state.ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}`}>{state.message}</span>}
        </div>
      </form>
      <form action={resetSettingsGroup} className="mt-2">
        <input type="hidden" name="group" value={group} />
        <button className="text-xs text-zinc-500 underline">Reset this group to defaults</button>
      </form>
    </div>
  );
}
