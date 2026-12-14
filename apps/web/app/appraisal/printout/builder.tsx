"use client";
import { useState, useTransition } from "react";
import type { SheetData } from "@bd/db/printout";
import { PreAppraisalSheet, type SheetHeader } from "@/components/pre-appraisal-sheet";
import { buildSheet, saveCase } from "./actions";

const input = "w-full rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900";
const label = "block text-xs font-medium text-zinc-600 dark:text-zinc-400";
const digits = (v: string) => v.replace(/[^\d]/g, "");
const COMMON_MAKES = ["Acura", "Audi", "BMW", "Buick", "Cadillac", "Chevrolet", "Chrysler", "Dodge", "Ford", "Genesis", "GMC", "Honda", "Hyundai", "Infiniti", "Jeep", "Kia", "Land Rover", "Lexus", "Lincoln", "Mazda", "Mercedes-Benz", "Mitsubishi", "Nissan", "Porsche", "Ram", "Subaru", "Tesla", "Toyota", "Volkswagen", "Volvo"];
const toCents = (v: string) => (digits(v) ? Number(digits(v)) * 100 : null);

export function PrintoutBuilder({ models, practice }: { models: string[]; practice: boolean }) {
  const [vin, setVin] = useState("");
  const [year, setYear] = useState("");
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  // Print-only. Lives in this component's state, is never sent to the server, and is gone on reload.
  const [customerName, setCustomerName] = useState("");
  const [header, setHeader] = useState<Omit<SheetHeader, "customerName">>({ miles: "", appointment: "", trim: "", engine: "", kbbLow: "", kbbHigh: "" });
  const [sheet, setSheet] = useState<SheetData | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = (k: keyof typeof header) => (e: React.ChangeEvent<HTMLInputElement>) => setHeader({ ...header, [k]: e.target.value });

  const build = () => start(async () => {
    setMsg(null);
    const data = await buildSheet({ vin: vin.trim(), year: year ? Number(year) : null, make, model });
    setSheet(data);
    if (data.year) setYear(String(data.year));
    if (data.model) setModel(data.model);
    if (data.make) setMake(data.make);
  });

  const save = () => start(async () => {
    if (!sheet?.year || !sheet.model) return setMsg("Build a sheet with a year and model first.");
    const res = await saveCase({
      vin: sheet.vin, year: sheet.year, make: sheet.make, model: sheet.model,
      trim: header.trim || null, miles: digits(header.miles) ? Number(digits(header.miles)) : null,
      kbbLowCents: toCents(header.kbbLow), kbbHighCents: toCents(header.kbbHigh),
    });
    setMsg(`Saved as ${res.label}. The customer name was not saved.`);
  });

  return (
    <>
      <form className="no-print grid gap-3 rounded-lg border border-zinc-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4 dark:border-zinc-800 dark:bg-zinc-900" onSubmit={(e) => { e.preventDefault(); build(); }} autoComplete="off">
        <div className="sm:col-span-2 lg:col-span-1">
          <label className={label} htmlFor="vin">VIN (17 characters, use * for unknown ones)</label>
          <input id="vin" className={`${input} font-mono uppercase`} maxLength={17} value={vin} onChange={(e) => setVin(e.target.value.toUpperCase())} spellCheck={false} />
        </div>
        <div>
          <label className={label} htmlFor="year">Year</label>
          <input id="year" className={input} inputMode="numeric" value={year} onChange={(e) => setYear(digits(e.target.value).slice(0, 4))} />
        </div>
        <div>
          <label className={label} htmlFor="make">Make (any)</label>
          <input id="make" className={input} list="makes" placeholder="Nissan" value={make} onChange={(e) => setMake(e.target.value)} />
          <datalist id="makes">{COMMON_MAKES.map((m) => <option key={m} value={m} />)}</datalist>
        </div>
        <div>
          <label className={label} htmlFor="model">Model</label>
          <input id="model" className={input} list="models" value={model} onChange={(e) => setModel(e.target.value)} />
          <datalist id="models">{(!make || /^nissan$/i.test(make.trim()) ? models : []).map((m) => <option key={m} value={m} />)}</datalist>
        </div>
        <div className="sm:col-span-2">
          <label className={label} htmlFor="cust">Customer name (prints only, never saved)</label>
          <input id="cust" name="print-only-name" className={input} value={customerName} onChange={(e) => setCustomerName(e.target.value)} autoComplete="off" data-lpignore="true" />
          {practice && <p className="mt-1 rounded bg-amber-100 px-2 py-1 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-200">Practice mode: use a fictional name.</p>}
        </div>
        <div><label className={label} htmlFor="miles">Stated miles</label><input id="miles" className={input} inputMode="numeric" value={header.miles} onChange={set("miles")} /></div>
        <div><label className={label} htmlFor="appt">Appointment</label><input id="appt" className={input} value={header.appointment} onChange={set("appointment")} /></div>
        <div><label className={label} htmlFor="trim">Trim / cab / drive (optional)</label><input id="trim" className={input} value={header.trim} onChange={set("trim")} /></div>
        <div><label className={label} htmlFor="engine">Engine / trans (optional)</label><input id="engine" className={input} value={header.engine} onChange={set("engine")} /></div>
        <div><label className={label} htmlFor="klo">KBB ICO low $</label><input id="klo" className={input} inputMode="numeric" value={header.kbbLow} onChange={set("kbbLow")} /></div>
        <div><label className={label} htmlFor="khi">KBB ICO high $</label><input id="khi" className={input} inputMode="numeric" value={header.kbbHigh} onChange={set("kbbHigh")} /></div>
        <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:col-span-4">
          <button type="submit" disabled={pending} className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900">{pending ? "Working..." : "Build sheet"}</button>
          <button type="button" disabled={!sheet} onClick={() => window.print()} className="rounded-md border border-zinc-300 px-4 py-2 text-sm disabled:opacity-50 dark:border-zinc-700">Print</button>
          <button type="button" disabled={!sheet || pending} onClick={save} className="rounded-md border border-zinc-300 px-4 py-2 text-sm disabled:opacity-50 dark:border-zinc-700">Save as a case</button>
          {sheet && (sheet.vin || (sheet.year && sheet.model)) && (
            <a href={`/comps?${new URLSearchParams(sheet.vin && !sheet.vin.includes("*") ? { vin: sheet.vin, ...(digits(header.miles) && { miles: digits(header.miles) }) } : { year: String(sheet.year ?? ""), make: sheet.make, model: sheet.model ?? "", ...(digits(header.miles) && { miles: digits(header.miles) }) }).toString()}`} className="rounded-md border border-zinc-300 px-4 py-2 text-sm no-underline dark:border-zinc-700">Market comps for this car</a>
          )}
          {msg && <span className="text-sm" role="status">{msg}</span>}
        </div>
      </form>
      {sheet && (
        <div className="mt-4 overflow-x-auto rounded-lg border border-zinc-200 print:mt-0 print:border-0 dark:border-zinc-800">
          <PreAppraisalSheet data={sheet} header={{ ...header, customerName }} practice={practice} />
        </div>
      )}
    </>
  );
}
