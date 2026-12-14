/**
 * The printable pre-appraisal sheet (ADDENDUM_VIN_PRINTOUT.md, layout from the appraisal-intel prototype).
 * Pure: no hooks, no data access. The customer name arrives as a prop from the print view's state only.
 */
import type { ReactNode } from "react";
import type { SheetData } from "@bd/db/printout";

export interface SheetHeader {
  customerName: string;
  miles: string;
  appointment: string;
  trim: string;
  engine: string;
  kbbLow: string;
  kbbHigh: string;
}

const money = (cents: number | null) => (cents == null ? "?" : `$${Math.round(cents / 100).toLocaleString("en-US")}`);
const SEV: Record<string, string> = { RED: "bg-red-600 text-white", AMBER: "bg-amber-400 text-black", INFO: "bg-sky-200 text-black" };
const STATUS_TONE: Record<string, string> = { verified: "text-green-800", partial: "text-amber-800", unverified: "text-red-800" };

function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "col-span-2" : ""}>
      <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">{label}</div>
      <div className="min-h-5 text-sm">{children}</div>
    </div>
  );
}

export function PreAppraisalSheet({ data, header, practice }: { data: SheetData; header: SheetHeader; practice: boolean }) {
  const ymm = [data.year, data.make, data.model].filter(Boolean).join(" ");
  const d = data.decode;
  const engine = header.engine || [d?.displacementL ? `${d.displacementL}L` : "", d?.cylinders ? `${d.cylinders} cyl` : "", d?.engineModel ?? "", d?.transmissionText ?? ""].filter(Boolean).join(" ");
  const trim = header.trim || [d?.trim, d?.cab, d?.drive].filter(Boolean).join(" ");
  const dollars = (v: string) => (v.replace(/[^\d]/g, "") ? Number(v.replace(/[^\d]/g, "")).toLocaleString("en-US") : "?");
  const kbb = header.kbbLow || header.kbbHigh ? `$${dollars(header.kbbLow)} to $${dollars(header.kbbHigh)}` : "not entered";

  return (
    <article className="sheet mx-auto max-w-[8.5in] bg-white p-6 text-black print:max-w-none print:p-0" aria-label="Pre-appraisal sheet">
      <h1 className="text-xl font-bold">Pre-appraisal sheet: {ymm || "vehicle not set"} {trim}</h1>
      <p className="text-xs text-zinc-600">
        {practice ? "PRACTICE MODE. " : ""}Not KBB data except the range typed below. Costs are rough and unverified unless a source is shown.
      </p>

      <section className="mt-2 grid grid-cols-4 gap-x-4 gap-y-2 rounded border border-zinc-400 p-3">
        <Field label="Customer (print only)">{header.customerName}</Field>
        <Field label="VIN"><span className="font-mono text-xs">{data.vin ?? ""}</span></Field>
        <Field label="Appointment">{header.appointment}</Field>
        <Field label="Miles (stated)">{header.miles}</Field>
        <Field label="Year / Make / Model">{ymm}</Field>
        <Field label="Trim / Cab / Drive">{trim}</Field>
        <Field label="Engine / Trans">{engine}</Field>
        <Field label="Generation">{data.generation ? `${data.generation.generation} (${data.generation.yearFrom} to ${data.generation.yearTo}) ${data.generation.status}` : data.inCatalog ? "not in database" : `${data.make} not in catalog yet`}</Field>
        <Field label="KBB range (from lead ICO, typed by hand)" wide>{kbb}</Field>
        <Field label="Public market snapshot (not KBB)" wide>
          {data.market
            ? `${data.market.listings ?? "?"} listings, ${money(data.market.lowCents)} to ${money(data.market.highCents)} asking${data.market.avgCents ? `, sample avg ${money(data.market.avgCents)}` : ""}${data.market.avgMiles ? ` at about ${data.market.avgMiles.toLocaleString("en-US")} miles` : ""}. ${data.market.kind} Retrieved ${data.market.retrievedAt ?? "?"} [${data.market.sourceKey}].`
            : "none on file"}
        </Field>
      </section>

      {data.notes.length > 0 && <ul className="mt-2 text-xs text-zinc-700">{data.notes.map((n) => <li key={n}>{n}</li>)}</ul>}

      <h2 className="mt-4 border-b border-zinc-400 text-base font-bold">Top issues for this vehicle (check these first)</h2>
      {data.issues.length ? (
        <table className="mt-1 table-fixed text-xs" data-testid="issues">
          <colgroup><col className="w-[7%]" /><col className="w-[35%]" /><col className="w-[36%]" /><col className="w-[13%]" /><col className="w-[9%]" /></colgroup>
          <thead><tr><th>Sev</th><th>Issue</th><th>How to check</th><th>Ref</th><th>Result</th></tr></thead>
          <tbody>
            {data.issues.map((i) => (
              <tr key={i.code} data-code={i.code} className={i.mayNotApply ? "opacity-50" : ""}>
                <td><span className={`rounded px-1 font-bold ${SEV[i.severity]}`}>{i.severity}</span></td>
                <td>
                  <b>{i.component}</b> <span className="text-zinc-500">{i.code}</span><br />{i.issue}
                  <br /><span className="text-zinc-600">Cost: {i.costText}</span>
                  {i.mayNotApply && <><br /><span className="italic">May not apply: {i.mayNotApply}</span></>}
                </td>
                <td>{i.howToCheck}</td>
                <td>{i.refId || i.refType}<br /><span className={`font-semibold ${STATUS_TONE[i.status]}`}>{i.status}</span>{i.sourceKeys.length > 0 && <><br /><span className="text-zinc-500">{i.sourceKeys.join(", ")}</span></>}</td>
                <td className="whitespace-nowrap">&#9744; Pass<br />&#9744; Flag<br />&#9744; Walk</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="mt-1 text-sm" data-testid="no-data">No data for this make or model yet.{!data.inCatalog && ` ${data.make} is not in the issue catalog (Nissan only so far). Use the NHTSA recalls and the general checklist below.`}</p>
      )}

      <h2 className="mt-4 border-b border-zinc-400 text-base font-bold">NHTSA recalls for {ymm || "this vehicle"}</h2>
      {data.recalls.rows.length ? (
        <table className="mt-1 text-xs" data-testid="recalls">
          <thead><tr><th>Campaign</th><th>Component</th><th>Summary</th><th>Open?</th></tr></thead>
          <tbody>
            {data.recalls.rows.map((r) => (
              <tr key={r.campaignNumber}>
                <td className="font-mono">{r.campaignNumber}{(r.parkIt || r.parkOutside) && <><br /><b>{r.parkIt ? "PARK IT" : "PARK OUTSIDE"}</b></>}</td>
                <td>{r.component}</td>
                <td>{r.summary}</td>
                <td className="whitespace-nowrap">&#9744; Done<br />&#9744; Open</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="mt-1 text-xs text-zinc-700">{data.recalls.from === "none" ? "Live recall list not loaded (offline or not reached)." : "NHTSA lists no recalls for this year, make and model."}</p>
      )}
      <p className="mt-1 text-xs font-semibold">Always run this exact VIN at nhtsa.gov/recalls to see what is still open.</p>

      <h2 className="mt-4 border-b border-zinc-400 text-base font-bold">General checklist</h2>
      <div className="mt-1 grid grid-cols-2 gap-x-6 gap-y-2 text-xs" data-testid="checklist">
        {data.checklist.map((sec) => (
          <section key={sec.section} className="break-inside-avoid">
            <b>{sec.section}</b>
            <ul>{sec.items.map((x) => <li key={x}>&#9744; {x}</li>)}</ul>
          </section>
        ))}
      </div>

      <h2 className="mt-4 border-b border-zinc-400 text-base font-bold">Walk-away rules</h2>
      <ul className="mt-1 columns-2 text-xs">{data.walkaway.map((x) => <li key={x}>&#9744; {x}</li>)}</ul>

      <h2 className="mt-4 border-b border-zinc-400 text-base font-bold">Numbers</h2>
      <div className="mt-1 grid grid-cols-4 gap-3 rounded border border-zinc-400 p-3 text-sm">
        <div><b>Recon estimate</b><br />$________</div>
        <div><b>Expected retail</b><br />$________</div>
        <div><b>Expected wholesale</b><br />$________</div>
        <div><b>Max buy</b><br />$________</div>
        <div className="col-span-4"><b>Verdict</b> &#9744; Buy &#9744; Pass &#9744; Walk &#9744; Send to desk. Notes: ____________________________________</div>
      </div>

      <footer className="mt-4 border-t border-zinc-300 pt-1 text-[10px] text-zinc-600">
        Data {data.footer.catalogVersion ?? "none"} (built {data.footer.built ?? "?"}). Sheet built {data.builtAt.slice(0, 10)}.
        {data.recalls.retrievedAt && ` Recalls from NHTSA, retrieved ${data.recalls.retrievedAt.slice(0, 10)}.`}
        {data.footer.sources.length > 0 && ` Sources: ${data.footer.sources.map((s) => s.key).join(", ")}.`}
      </footer>
    </article>
  );
}
