import { asc, desc, eq } from "drizzle-orm";
import { formatCents, formatPct } from "@bd/core";
import { cpiChange, fredPageUrl } from "@bd/feeds";
import { db, s, getSettings } from "@/lib/db";
import { feedHealth, feedById } from "@/lib/feeds";
import { today, addDays, fmtDate } from "@/lib/dates";
import { Card, PageHeader, NotStarted, Badge, TableWrap, Empty, Updated } from "@/components/ui";

export const metadata = { title: "Market Pulse" };

export default function MarketPage() {
  const practice = !getSettings().value.general.storeAiApproved;
  const d = today();
  const readings = db().select().from(s.indexReadings).where(eq(s.indexReadings.isPractice, practice)).orderBy(desc(s.indexReadings.period)).limit(6).all();
  const comps = db().select().from(s.comps).where(eq(s.comps.isPractice, practice)).orderBy(desc(s.comps.dateSeen)).all();
  // The FRED series is public data, so real points win over practice points whenever the feed has pulled them.
  const fredFeed = feedById(feedHealth(), "fred-cpi");
  const realCpi = db().select().from(s.cpiPoints).where(eq(s.cpiPoints.isPractice, false)).orderBy(asc(s.cpiPoints.period)).all();
  const cpi = (realCpi.length ? realCpi : db().select().from(s.cpiPoints).where(eq(s.cpiPoints.isPractice, true)).orderBy(asc(s.cpiPoints.period)).all()).slice(-36);
  const cpiIsReal = realCpi.length > 0;
  const change = cpiIsReal ? cpiChange(realCpi.map((p) => ({ seriesId: p.seriesId, period: p.period, value: p.value }))) : null;
  const cal = db().select().from(s.releaseCalendar).orderBy(asc(s.releaseCalendar.releaseDate)).all();
  const upcoming = cal.filter((c) => c.releaseDate >= d).slice(0, 4);
  const stale = addDays(d, -30);

  // Simple inline sparkline for the practice CPI series
  const w = 600, h = 120, pad = 6;
  const vals = cpi.map((p) => p.value);
  const min = Math.min(...vals), max = Math.max(...vals);
  const pts = cpi.map((p, i) => `${pad + (i * (w - 2 * pad)) / Math.max(1, cpi.length - 1)},${h - pad - ((p.value - min) / Math.max(0.001, max - min)) * (h - 2 * pad)}`).join(" ");

  return (
    <>
      <PageHeader title="Market Pulse" lead="Wholesale index, used car price trend and the comps you type in. No marketplace scraping, ever." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Manheim index readings" right={practice ? <Badge tone="amber">Practice values</Badge> : undefined}>
          <TableWrap><table>
            <thead><tr><th>Month</th><th className="text-right">Value</th><th className="text-right">vs last month</th><th className="text-right">vs last year</th></tr></thead>
            <tbody>{readings.map((r) => <tr key={r.id}><td>{r.period}</td><td className="text-right tabular-nums">{r.value.toFixed(1)}</td><td className="text-right tabular-nums">{formatPct(r.mom, 1)}</td><td className="text-right tabular-nums">{formatPct(r.yoy, 1)}</td></tr>)}</tbody>
          </table></TableWrap>
          {!readings.length && <Empty>No readings typed in yet.</Empty>}
          <p className="mt-2 text-xs text-zinc-500">Real readings get typed in by hand from Cox Automotive (Phase 1 form).</p>
        </Card>
        <Card title="Release calendar (2026)">
          <ul className="space-y-1 text-sm">{upcoming.map((c) => <li key={c.id} className="flex items-center gap-2"><span className="tabular-nums">{fmtDate(c.releaseDate)}</span><Badge tone={c.kind === "full_month" ? "blue" : "gray"}>{c.kind === "full_month" ? "Full month" : "Mid-month (tentative)"}</Badge></li>)}</ul>
          {!upcoming.length && <Empty>No more 2026 dates. Add 2027 when Cox publishes it.</Empty>}
          <p className="mt-2 text-xs text-zinc-500">Source: Cox Automotive 2026 release dates (BUILD_SHEET 6.3). Releases at 6 a.m. Pacific.</p>
        </Card>
        <Card title="Used cars and trucks price index, 36 months" right={cpiIsReal ? <Updated at={fredFeed.lastSuccessAt} stale={fredFeed.stale} enabled={fredFeed.enabled} failures={fredFeed.consecutiveFailures} /> : <Badge tone="amber">Practice values</Badge>} className="lg:col-span-2">
          {change && (
            <p className="mb-2 text-sm"><strong>{change.latest.value.toFixed(1)}</strong> in {change.latest.period}{change.mom != null && <>, {formatPct(change.mom, 1)} vs last month</>}{change.yoy != null && <>, {formatPct(change.yoy, 1)} vs a year ago</>}. Index, 1982 to 1984 = 100.</p>
          )}
          {cpi.length > 1 ? (
            <svg viewBox={`0 0 ${w} ${h}`} className="h-32 w-full" role="img" aria-label={`${cpiIsReal ? "" : "Practice "}used car price index trend, ${cpi[0].period} to ${cpi[cpi.length - 1].period}`}>
              <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2" className="text-sky-600" />
            </svg>
          ) : <Empty>No data yet.</Empty>}
          <p className="mt-1 text-xs text-zinc-500">{cpiIsReal ? <>Source: <a href={fredPageUrl(realCpi[0].seriesId)} target="_blank" rel="noreferrer" className="underline">FRED {realCpi[0].seriesId}</a> (U.S. Bureau of Labor Statistics via the St. Louis Fed), seasonally adjusted. Pulled daily; new months land around the middle of the month.</> : "Real series: FRED CUSR0000SETA02, pulled after the first feed run."}</p>
        </Card>
      </div>
      <Card title="Local comps (typed in by hand)" className="mt-4" right={practice ? <Badge tone="amber">Practice values</Badge> : undefined}>
        <TableWrap><table>
          <thead><tr><th>Seen</th><th>Source</th><th>Vehicle</th><th className="text-right">Miles</th><th className="text-right">Asking</th><th>ZIP</th></tr></thead>
          <tbody>{comps.map((c) => (
            <tr key={c.id} className={c.dateSeen < stale ? "opacity-40" : ""}><td className="whitespace-nowrap">{fmtDate(c.dateSeen)}</td><td>{c.sourceType}</td><td>{c.year} {c.make} {c.model} {c.trim}</td><td className="text-right tabular-nums">{c.miles?.toLocaleString()}</td><td className="text-right tabular-nums">{formatCents(c.askingCents)}</td><td>{c.locationZip}</td></tr>
          ))}</tbody>
        </table></TableWrap>
        {!comps.length && <Empty>No comps yet. Look up a car on Market comps and press Keep, or add one you found.</Empty>}
        <p className="mt-2 text-xs text-zinc-500">Comps older than 30 days fade out. Add comps on the <a href="/comps" className="underline">Market comps</a> screen.</p>
      </Card>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <NotStarted title="Market headlines" phase="Phase 1, optional" href="/settings/connections">Headline search feeds, off by default. Headlines and links only.</NotStarted>
        <NotStarted title="Licensed market data" phase="Phase 6, paid" href="/settings/connections">MarketCheck comps within your radius. Off until you decide to buy a plan.</NotStarted>
      </div>
    </>
  );
}
