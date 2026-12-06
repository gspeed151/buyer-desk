import Link from "next/link";
import { asc, eq, inArray } from "drizzle-orm";
import { db, s } from "@/lib/db";
import { Card, PageHeader, SeverityBadge, StatusBadge, NotStarted, Badge, TableWrap, Empty } from "@/components/ui";

const TABS = [
  { key: "issues", label: "Known issues" },
  { key: "generations", label: "Generations" },
  { key: "verify", label: "Verify queue" },
  { key: "feeds", label: "News, recalls, incentives" },
] as const;

type SP = Promise<{ tab?: string; model?: string; severity?: string; year?: string }>;

export default async function NissanPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === sp.tab)?.key ?? "issues";
  const make = db().select().from(s.catalogMakes).where(eq(s.catalogMakes.make, "Nissan")).get();
  return (
    <>
      <PageHeader
        title="Nissan Intel"
        lead={`Catalog ${make?.catalogVersion ?? ""}, built ${make?.builtOn ?? "?"}. Status badges show what is verified. Nothing here was upgraded on load.`}
      />
      <div className="no-print mb-4 flex flex-wrap gap-2" role="tablist">
        {TABS.map((t) => (
          <Link key={t.key} href={`/nissan?tab=${t.key}`} role="tab" aria-selected={tab === t.key}
            className={`rounded-full border px-3 py-1 text-sm no-underline ${tab === t.key ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900" : "border-zinc-300 dark:border-zinc-700"}`}>
            {t.label}
          </Link>
        ))}
      </div>
      {tab === "issues" && <Issues sp={sp} />}
      {tab === "generations" && <Generations />}
      {tab === "verify" && <Verify />}
      {tab === "feeds" && <Feeds />}
    </>
  );
}

function issueSources() {
  const rows = db().select({ issueId: s.knownIssueSources.issueId, url: s.catalogSources.url }).from(s.knownIssueSources)
    .innerJoin(s.catalogSources, eq(s.catalogSources.id, s.knownIssueSources.sourceId)).all();
  const map = new Map<string, string[]>();
  for (const r of rows) map.set(r.issueId, [...(map.get(r.issueId) ?? []), r.url]);
  return map;
}

function Issues({ sp }: { sp: Awaited<SP> }) {
  let issues = db().select().from(s.knownIssues).orderBy(asc(s.knownIssues.code)).all();
  const models = [...new Set(issues.flatMap((i) => i.models))].sort();
  if (sp.model) issues = issues.filter((i) => i.models.includes(sp.model!));
  if (sp.severity) issues = issues.filter((i) => i.severity === sp.severity);
  const yr = sp.year ? Number(sp.year) : null;
  if (yr) issues = issues.filter((i) => i.yearFrom <= yr && yr <= i.yearTo);
  const srcs = issueSources();
  return (
    <>
      <form className="no-print mb-4 flex flex-wrap items-end gap-3 text-sm" method="get">
        <input type="hidden" name="tab" value="issues" />
        <label className="flex flex-col gap-1">Model
          <select name="model" defaultValue={sp.model ?? ""} className="rounded-md border border-zinc-300 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-zinc-900">
            <option value="">All</option>{models.map((m) => <option key={m}>{m}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1">Year
          <input name="year" inputMode="numeric" defaultValue={sp.year ?? ""} placeholder="2016" className="w-24 rounded-md border border-zinc-300 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-zinc-900" />
        </label>
        <label className="flex flex-col gap-1">Severity
          <select name="severity" defaultValue={sp.severity ?? ""} className="rounded-md border border-zinc-300 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-zinc-900">
            <option value="">All</option><option>RED</option><option>AMBER</option><option>INFO</option>
          </select>
        </label>
        <button className="rounded-md bg-zinc-900 px-3 py-1.5 text-white dark:bg-zinc-100 dark:text-zinc-900">Filter</button>
        <Link href="/nissan?tab=issues" className="py-1.5">Clear</Link>
      </form>
      <p className="mb-3 text-sm text-zinc-500">{issues.length} issues. RED means walk away or major repair, AMBER means price it in, INFO means know it. Cost ranges are shop estimates unless a source says otherwise.</p>
      <div className="space-y-3">
        {issues.map((i) => (
          <Card key={i.id}>
            <details>
              <summary className="cursor-pointer list-none">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-zinc-500">{i.code}</span>
                  <SeverityBadge s={i.severity} />
                  <StatusBadge s={i.status} />
                  <span className="font-medium">{i.component}</span>
                  <span className="text-sm text-zinc-500">{i.models.join(", ")} · {i.yearFrom === i.yearTo ? i.yearFrom : `${i.yearFrom} to ${i.yearTo}`} · {i.powertrain}</span>
                </div>
                <p className="mt-1 text-sm">{i.issue}</p>
              </summary>
              <dl className="mt-3 grid gap-3 text-sm md:grid-cols-2">
                <div><dt className="font-medium">Symptoms</dt><dd className="text-zinc-700 dark:text-zinc-300">{i.symptoms}</dd></div>
                <div><dt className="font-medium">How to check on the lot</dt><dd className="text-zinc-700 dark:text-zinc-300">{i.howToCheck}</dd></div>
                <div><dt className="font-medium">Cost</dt><dd className="text-zinc-700 dark:text-zinc-300">{i.costText || "No verified cost yet"}</dd></div>
                <div><dt className="font-medium">Reference</dt><dd className="text-zinc-700 dark:text-zinc-300">{[i.refType, i.refId].filter(Boolean).join(": ") || "None"}</dd></div>
                {i.notes && <div className="md:col-span-2"><dt className="font-medium">Notes</dt><dd className="text-zinc-700 dark:text-zinc-300">{i.notes}</dd></div>}
                <div className="md:col-span-2"><dt className="font-medium">Sources</dt><dd>
                  {(srcs.get(i.id) ?? []).length ? (
                    <ul className="list-inside list-disc">{srcs.get(i.id)!.map((u) => <li key={u}><a href={u} target="_blank" rel="noreferrer" className="break-all text-sky-700 underline dark:text-sky-400">{u}</a></li>)}</ul>
                  ) : <span className="text-zinc-500">No source yet. Listed in the verify queue.</span>}
                </dd></div>
              </dl>
            </details>
          </Card>
        ))}
        {!issues.length && <Empty>No issues match those filters.</Empty>}
      </div>
    </>
  );
}

function Generations() {
  const gens = db().select().from(s.vehicleGenerations).orderBy(asc(s.vehicleGenerations.model), asc(s.vehicleGenerations.yearFrom)).all();
  return (
    <Card title={`${gens.length} generations`}>
      <TableWrap>
        <table>
          <thead><tr><th>Model</th><th>Gen</th><th>Years</th><th>Body</th><th>Engines</th><th>Transmissions</th><th>Trims</th><th>Status</th></tr></thead>
          <tbody>
            {gens.map((g) => (
              <tr key={g.id}>
                <td className="font-medium">{g.model}</td><td className="font-mono text-xs">{g.generation}</td>
                <td className="whitespace-nowrap tabular-nums">{g.yearFrom} to {g.yearTo}</td><td>{g.body}</td>
                <td>{g.engines.join("; ")}</td><td>{g.transmissions.join("; ")}</td><td>{g.trims.join(", ")}</td>
                <td><StatusBadge s={g.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
    </Card>
  );
}

function Verify() {
  const issues = db().select().from(s.knownIssues).where(inArray(s.knownIssues.status, ["partial", "unverified"])).orderBy(asc(s.knownIssues.code)).all();
  const gens = db().select().from(s.vehicleGenerations).where(inArray(s.vehicleGenerations.status, ["partial", "unverified"])).all();
  const sources = db().select().from(s.catalogSources).all();
  const undated = sources.filter((x) => !x.retrievedAt).length;
  return (
    <div className="space-y-4">
      <Card title="What still needs checking">
        <ul className="list-inside list-disc text-sm">
          <li><strong>{issues.length}</strong> known issues are partial or unverified.</li>
          <li><strong>{gens.length}</strong> of the generation rows are partial or unverified and have no source link yet.</li>
          <li><strong>{undated}</strong> of {sources.length} source links have no "retrieved" date yet.</li>
          <li>Rule from the cataloging process: re-check every RED row every 6 months, and whenever a new recall lands.</li>
        </ul>
      </Card>
      <Card title="Issues to verify">
        <TableWrap><table>
          <thead><tr><th>Code</th><th>Severity</th><th>Status</th><th>Component</th><th>Models</th><th>Years</th></tr></thead>
          <tbody>{issues.map((i) => (
            <tr key={i.id}><td className="font-mono text-xs">{i.code}</td><td><SeverityBadge s={i.severity} /></td><td><StatusBadge s={i.status} /></td><td>{i.component}</td><td>{i.models.join(", ")}</td><td className="whitespace-nowrap">{i.yearFrom} to {i.yearTo}</td></tr>
          ))}</tbody>
        </table></TableWrap>
      </Card>
    </div>
  );
}

function Feeds() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <NotStarted title="Lineup and trims" phase="Phase 1" href="/settings/connections">Model names come from the free government vPIC list. Trims, MSRP and features stay empty until you add them with a cited source.</NotStarted>
      <NotStarted title="Nissan news" phase="Phase 1" href="/settings/connections">Nissan newsroom headlines, tagged by model.</NotStarted>
      <NotStarted title="Recalls" phase="Phase 1" href="/settings/connections">Daily NHTSA recall pull for every Nissan model from the last 15 years, with alerts on new campaigns.</NotStarted>
      <NotStarted title="Complaints" phase="Phase 1, probe first" href="/settings/connections">NHTSA owner complaints grouped by part.</NotStarted>
      <NotStarted title="Incentives" phase="Phase 1 manual form, Phase 6 paid feed">Typed in by hand with a source link. Expired rows grey out.</NotStarted>
      <Card title="Not on this page">
        <p className="text-sm">Incentive amounts, MSRP and repair costs are never filled in by the app without a cited source. <Badge tone="gray">No invented facts</Badge></p>
      </Card>
    </div>
  );
}
