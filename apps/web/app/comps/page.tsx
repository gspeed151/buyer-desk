import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import { buildHub, type HubData } from "@bd/db";
import { formatCents, formatPacific } from "@bd/core";
import { db, getSettings } from "@/lib/db";
import { fmtDate } from "@/lib/dates";
import { Badge, Card, Empty, PageHeader, SeverityBadge, TableWrap } from "@/components/ui";
import { AddCompForm } from "./add-comp-form";
import { keepListingAction } from "./actions";

export const metadata = { title: "Market comps" };
export const dynamic = "force-dynamic";

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const digits = (v: string) => v.replace(/[^\d]/g, "");

const input = "w-full rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900";
const label = "block text-xs font-medium text-zinc-600 dark:text-zinc-400";

export default async function CompsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const vin = one(sp.vin).trim().toUpperCase();
  const year = digits(one(sp.year)).slice(0, 4);
  const make = one(sp.make).trim();
  const model = one(sp.model).trim();
  const miles = digits(one(sp.miles));
  const settings = getSettings().value;
  const practice = !settings.general.storeAiApproved;
  const asked = !!(vin || (year && model));
  const hub = asked ? await buildHub(db(), { vin, year: year ? Number(year) : null, make, model, miles: miles ? Number(miles) : null, refresh: one(sp.refresh) === "1" }, settings) : null;
  const qs = new URLSearchParams({ ...(vin && { vin }), ...(year && { year }), ...(make && { make }), ...(model && { model }), ...(miles && { miles }) });

  return (
    <>
      <PageHeader title="Market comps" lead="Everything about one car in one spot: what the VIN says, recalls and known problems, what the same car is listed for within your radius, and the wholesale sources you will plug in later. This screen does not print.">
        <Link href="/appraisal/printout" className="text-sm">VIN decoder and printout</Link>
      </PageHeader>

      <form method="get" className="grid gap-3 rounded-lg border border-zinc-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-6 dark:border-zinc-800 dark:bg-zinc-900" autoComplete="off">
        <div className="sm:col-span-2">
          <label className={label} htmlFor="vin">VIN</label>
          <input id="vin" name="vin" className={`${input} font-mono uppercase`} maxLength={17} defaultValue={vin} spellCheck={false} />
        </div>
        <div><label className={label} htmlFor="year">Year (if no VIN)</label><input id="year" name="year" className={input} inputMode="numeric" maxLength={4} defaultValue={year} /></div>
        <div><label className={label} htmlFor="make">Make (if no VIN)</label><input id="make" name="make" className={input} placeholder="Nissan" defaultValue={make} /></div>
        <div><label className={label} htmlFor="model">Model (if no VIN)</label><input id="model" name="model" className={input} defaultValue={model} /></div>
        <div><label className={label} htmlFor="miles">Miles on this car</label><input id="miles" name="miles" className={input} inputMode="numeric" defaultValue={miles} /></div>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-6">
          <button className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white dark:bg-zinc-100 dark:text-zinc-900">Look it up</button>
          <span className="text-xs text-zinc-500">Searching within {settings.comps.radiusMiles} miles of {settings.comps.zip}. Change it in <Link href="/settings">Settings</Link> under Market comps.</span>
        </div>
      </form>

      {!hub ? (
        <Card className="mt-4"><Empty>Type a VIN and press Look it up. Add the miles to see listings with similar miles called out.</Empty></Card>
      ) : (
        <Hub hub={hub} practice={practice} refreshHref={`/comps?${qs.toString()}&refresh=1`} />
      )}
    </>
  );
}

function Hub({ hub, practice, refreshHref }: { hub: HubData; practice: boolean; refreshHref: string }) {
  const { sheet, retail, area } = hub;
  const d = sheet.decode;
  const title = [sheet.year, sheet.make, sheet.model, d?.trim].filter(Boolean).join(" ");
  const facts: [string, string | null][] = d ? [
    ["Body", [d.body, d.cab].filter(Boolean).join(", ") || null],
    ["Drive", d.drive],
    ["Engine", [d.displacementL ? `${d.displacementL} L` : null, d.cylinders ? `${d.cylinders} cyl` : null, d.engineModel].filter(Boolean).join(" ") || null],
    ["Transmission", d.transmissionText ?? d.transmission],
    ["Built in", d.plantCity],
  ] : [];
  const red = sheet.issues.filter((i) => i.severity === "RED").length;
  const amber = sheet.issues.filter((i) => i.severity === "AMBER").length;
  const yearSpan = area.yearsEitherSide ? `${sheet.year! - area.yearsEitherSide} to ${sheet.year! + area.yearsEitherSide}` : String(sheet.year ?? "");

  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-3 *:min-w-0">
      <Card title="The car" className="lg:col-span-1">
        <p className="text-lg font-semibold">{title || "Not decoded"}</p>
        {sheet.vin && <p className="font-mono text-xs text-zinc-500">{sheet.vin}</p>}
        {hub.miles != null && <p className="text-sm">{hub.miles.toLocaleString("en-US")} miles</p>}
        {facts.length > 0 && (
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            {facts.filter(([, v]) => v).map(([k, v]) => <Fragment key={k}><dt className="text-zinc-500">{k}</dt><dd>{v}</dd></Fragment>)}
          </dl>
        )}
        {sheet.generation && <p className="mt-2 text-xs text-zinc-500">Generation {sheet.generation.generation} ({sheet.generation.yearFrom} to {sheet.generation.yearTo})</p>}
        {sheet.notes.map((n) => <p key={n} className="mt-2 rounded bg-amber-50 px-2 py-1 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-200">{n}</p>)}
        <p className="mt-3 text-xs text-zinc-500">{d ? "Decoded by NHTSA vPIC (free government decoder)." : "Typed by hand. Enter the VIN for engine, drive and trim."}</p>
      </Card>

      <Card title="Watch-outs" className="lg:col-span-2" right={<Link href="/appraisal/printout" className="text-xs">Print the walkaround sheet</Link>}>
        <div className="flex flex-wrap gap-2 text-sm">
          {sheet.recalls.from === "none" && !sheet.recalls.retrievedAt
            ? <Badge tone="gray">Recalls unknown: NHTSA did not answer</Badge>
            : <Badge tone={sheet.recalls.rows.length ? "red" : "green"}>{sheet.recalls.rows.length} recall{sheet.recalls.rows.length === 1 ? "" : "s"} for this model year</Badge>}
          <Badge tone={red ? "red" : "gray"}>{red} red known issue{red === 1 ? "" : "s"}</Badge>
          <Badge tone={amber ? "amber" : "gray"}>{amber} amber</Badge>
        </div>
        {sheet.recalls.rows.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm">
            {sheet.recalls.rows.slice(0, 6).map((r) => (
              <li key={r.campaignNumber}><span className="font-mono text-xs">{r.campaignNumber}</span> {r.component}{r.parkIt && <Badge tone="red">Park it</Badge>}{r.parkOutside && <Badge tone="red">Park outside</Badge>}</li>
            ))}
            {sheet.recalls.rows.length > 6 && <li className="text-xs text-zinc-500">and {sheet.recalls.rows.length - 6} more on the printout</li>}
          </ul>
        )}
        <p className="mt-1 text-xs text-zinc-500">Recalls are by model year, not this exact VIN. Check the VIN at nhtsa.gov/recalls to see if they were fixed. {sheet.recalls.retrievedAt ? `Pulled ${formatPacific(sheet.recalls.retrievedAt)}.` : "NHTSA did not answer."}</p>
        {sheet.issues.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm">
            {sheet.issues.filter((i) => i.severity !== "INFO").slice(0, 6).map((i) => (
              <li key={i.code} className={i.mayNotApply ? "opacity-50" : ""}><SeverityBadge s={i.severity} /> {i.component}: {i.issue}</li>
            ))}
          </ul>
        )}
        {!sheet.hasData && <p className="mt-2 text-xs text-zinc-500">{sheet.inCatalog ? "No catalog data for this car yet, so known issues are empty." : `${sheet.make} is not in the issue catalog yet (Nissan only so far), so known issues are empty. Recalls above are live for any make.`}</p>}
      </Card>

      <Card title={`Retail comps within ${area.radiusMiles} miles of ${area.zip}`} className="lg:col-span-3" right={<RetailBadge hub={hub} refreshHref={refreshHref} />}>
        {retail.state === "connected" && retail.summary ? (
          <>
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <Mini label="Listings" value={retail.numFound.toLocaleString("en-US")} sub={retail.numFound > retail.listings.length ? `showing nearest ${retail.listings.length}` : `${yearSpan} ${sheet.model}`} />
              <Mini label="Median asking" value={formatCents(retail.summary.medianCents, { whole: true })} />
              <Mini label="Low" value={formatCents(retail.summary.lowCents, { whole: true })} />
              <Mini label="High" value={formatCents(retail.summary.highCents, { whole: true })} />
              <Mini label="Median miles" value={retail.summary.medianMiles?.toLocaleString("en-US") ?? "-"} />
              <Mini label="Median days listed" value={retail.summary.medianDays ?? "-"} />
            </div>
            {retail.summary.nearMiles && (
              <p className="mt-3 text-sm"><strong>Similar miles:</strong> {retail.summary.nearMiles.count} listing{retail.summary.nearMiles.count === 1 ? "" : "s"} within {retail.summary.nearMiles.band.toLocaleString("en-US")} miles of this car, median asking {formatCents(retail.summary.nearMiles.medianCents, { whole: true })}.</p>
            )}
            <p className="mt-1 text-xs text-zinc-500">{retail.summary.reason} These are dealer asking prices, not what cars sold for.</p>
            <TableWrap><table className="mt-3">
              <thead><tr><th>Vehicle</th><th className="text-right">Asking</th><th className="text-right">Miles</th><th className="text-right">Days</th><th>Seller</th><th className="text-right">Away</th><th aria-label="Actions" /></tr></thead>
              <tbody>{retail.listings.map((l) => {
                const near = hub.miles != null && l.miles != null && Math.abs(l.miles - hub.miles) <= 15_000;
                return (
                  <tr key={l.id} className={near ? "bg-sky-50 dark:bg-sky-950/40" : ""}>
                    <td>{l.url ? <a href={l.url} target="_blank" rel="noreferrer">{[l.year, l.make, l.model, l.trim].filter(Boolean).join(" ") || l.heading}</a> : [l.year, l.make, l.model, l.trim].filter(Boolean).join(" ")}</td>
                    <td className="text-right tabular-nums">{l.priceCents != null ? formatCents(l.priceCents, { whole: true }) : <span className="text-xs text-zinc-500">No price</span>}</td>
                    <td className="text-right tabular-nums">{l.miles?.toLocaleString("en-US") ?? "-"}</td>
                    <td className="text-right tabular-nums">{l.daysOnMarket ?? "-"}</td>
                    <td>{[l.dealer, l.city].filter(Boolean).join(", ")}</td>
                    <td className="text-right tabular-nums">{l.distMiles != null ? `${Math.round(l.distMiles)} mi` : "-"}</td>
                    <td>
                      <form action={keepListingAction}>
                        {Object.entries({ year: l.year ?? sheet.year, make: l.make ?? sheet.make, model: l.model ?? sheet.model, trim: l.trim, miles: l.miles, priceCents: l.priceCents, url: l.url, where: [l.dealer, l.city, l.state].filter(Boolean).join(", ") })
                          .map(([k, v]) => <input key={k} type="hidden" name={k} value={v == null ? "" : String(v)} />)}
                        <button className="text-xs text-sky-700 underline dark:text-sky-400">Keep</button>
                      </form>
                    </td>
                  </tr>
                );
              })}</tbody>
            </table></TableWrap>
            <p className="mt-2 text-xs text-zinc-500">Blue rows have miles close to this car. Keep saves a listing to your comps below. Source: MarketCheck licensed listings.</p>
          </>
        ) : retail.state === "not_connected" ? (
          <div className="text-sm">
            <p>{retail.message}</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-zinc-700 dark:text-zinc-300">
              <li>Sign up for the free MarketCheck API plan at <a href="https://www.marketcheck.com/apis/pricing/" target="_blank" rel="noreferrer">marketcheck.com</a> and copy your API key.</li>
              <li>In the BuyerDesk folder, open <code>apps/web/.env.local</code> (make it if it is not there) and add a line: <code>MARKETCHECK_API_KEY=your-key</code></li>
              <li>Stop and Start Buyer Desk. This card fills in by itself.</li>
            </ol>
            <p className="mt-2 text-xs text-zinc-500">Until then, use the one-click searches below and save what you find with the form at the bottom.</p>
          </div>
        ) : (
          <Empty>{retail.message}</Empty>
        )}
      </Card>

      <Card title="Search the big sites (opens in a new tab)" className="lg:col-span-2">
        {hub.links.length ? (
          <ul className="grid gap-2 sm:grid-cols-2">
            {hub.links.map((l) => (
              <li key={l.key} className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                <a href={l.url} target="_blank" rel="noreferrer" className="font-medium">{l.label}: {yearSpan} {sheet.make} {sheet.model}</a>
                {l.note && <p className="mt-1 text-xs text-zinc-500">{l.note}</p>}
              </li>
            ))}
          </ul>
        ) : <Empty>Needs a year and model.</Empty>}
        <p className="mt-2 text-xs text-zinc-500">These sites do not allow apps to read their pages, so Buyer Desk only builds the search for you. If a link lands on the wrong page, fix its address in Settings under Market comps.</p>
      </Card>

      <Card title="Wholesale and book values" className="lg:col-span-1">
        <ul className="space-y-3 text-sm">
          {hub.wholesale.map((w) => (
            <li key={w.key}>
              <div className="flex flex-wrap items-center gap-2"><span className="font-medium">{w.name}</span>
                {w.state === "connected" ? <Badge tone="green">Connected</Badge> : w.state === "key_found_not_built" ? <Badge tone="amber">Key found, adapter not built yet</Badge> : <Badge tone="gray">Not connected</Badge>}
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">{w.gives}</p>
              <p className="text-xs text-zinc-500">Needs: {w.needs}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-zinc-500">Got a number from one of these by hand? Type it into the case on the Appraisal page.</p>
      </Card>

      <Card title={`Your saved comps (${hub.saved.length})`} className="lg:col-span-3" right={practice ? <Badge tone="amber">Practice mode</Badge> : undefined}>
        {hub.saved.length ? (
          <TableWrap><table>
            <thead><tr><th>Seen</th><th>Source</th><th>Vehicle</th><th className="text-right">Miles</th><th className="text-right">Asking</th><th>Notes</th></tr></thead>
            <tbody>{hub.saved.map((c) => (
              <tr key={c.id}><td className="whitespace-nowrap">{fmtDate(c.dateSeen)}</td><td>{c.url ? <a href={c.url} target="_blank" rel="noreferrer">{c.sourceType}</a> : c.sourceType}</td><td>{c.year} {c.make} {c.model} {c.trim}</td><td className="text-right tabular-nums">{c.miles?.toLocaleString("en-US")}</td><td className="text-right tabular-nums">{formatCents(c.askingCents, { whole: true })}</td><td className="text-xs">{c.notes}</td></tr>
            ))}</tbody>
          </table></TableWrap>
        ) : <Empty>None yet for this year and model.</Empty>}
        {sheet.year && sheet.model && (
          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-medium">Add a comp you found</summary>
            <div className="mt-3"><AddCompForm year={sheet.year} make={sheet.make} model={sheet.model} zip={area.zip} sources={hub.links.map((l) => l.label).filter((l) => l !== "KBB values")} /></div>
          </details>
        )}
      </Card>
    </div>
  );
}

function RetailBadge({ hub, refreshHref }: { hub: HubData; refreshHref: string }) {
  const r = hub.retail;
  if (r.state === "connected") return <span className="flex items-center gap-2 text-xs text-zinc-500"><Badge tone="green">Live</Badge>{r.retrievedAt && <>{r.from === "cache" ? "Saved copy from" : "Pulled"} {formatPacific(r.retrievedAt)}</>}<Link href={refreshHref}>Refresh</Link></span>;
  if (r.state === "error") return <Badge tone="red">Problem</Badge>;
  if (r.state === "not_connected") return <Badge tone="gray">Not connected</Badge>;
  return null;
}

function Mini({ label, value, sub }: { label: string; value: ReactNode; sub?: string }) {
  return (
    <div className="rounded-lg bg-zinc-50 p-3 dark:bg-zinc-800/60">
      <div className="text-xs uppercase tracking-wide text-zinc-500">{label}</div>
      <div className="mt-1 text-xl font-semibold tabular-nums">{value}</div>
      {sub && <div className="text-xs text-zinc-500">{sub}</div>}
    </div>
  );
}
