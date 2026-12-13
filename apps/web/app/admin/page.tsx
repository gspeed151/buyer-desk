import Link from "next/link";
import { desc } from "drizzle-orm";
import { formatPacific } from "@bd/core";
import { db, s } from "@/lib/db";
import { feedHealth } from "@/lib/feeds";
import { PageHeader, Card, Empty, TableWrap, NotStarted, Badge, Updated } from "@/components/ui";
import { runFeedNow } from "../actions";

export const metadata = { title: "Admin" };

export default function AdminPage() {
  const feeds = feedHealth();
  const jobs = db().select().from(s.jobRuns).orderBy(desc(s.jobRuns.startedAt)).limit(20).all();
  const versions = db().select().from(s.catalogVersions).orderBy(desc(s.catalogVersions.loadedAt)).all();
  const backups = db().select().from(s.backups).orderBy(desc(s.backups.takenAt)).limit(14).all();
  const probes = db().select().from(s.probeResults).orderBy(desc(s.probeResults.ranAt)).limit(20).all();
  return (
    <>
      <PageHeader title="Admin" lead="Health of feeds, jobs, the catalog and backups. Feeds run on their own every 10 minutes while Buyer Desk is open." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Feed health" className="lg:col-span-2">
          <TableWrap><table>
            <thead><tr><th>Feed</th><th>Runs</th><th>Last success (Pacific)</th><th className="text-right">Items</th><th className="text-right">Failures in a row</th><th>Last message</th><th className="no-print"></th></tr></thead>
            <tbody>{feeds.map((f) => (
              <tr key={f.id}>
                <td className="whitespace-nowrap font-medium">{f.label}</td>
                <td className="whitespace-nowrap">{f.enabled ? f.schedule : <Badge tone="gray">Off</Badge>}</td>
                <td className="whitespace-nowrap"><Updated at={f.lastSuccessAt} stale={f.stale} enabled={f.enabled} failures={f.consecutiveFailures} /></td>
                <td className="text-right tabular-nums">{f.itemCount}</td>
                <td className="text-right tabular-nums">{f.consecutiveFailures}</td>
                <td className="max-w-xs text-xs text-zinc-500">{f.running ? <Badge tone="blue">Running now</Badge> : f.lastError ?? ""}</td>
                <td className="no-print text-right">
                  <form action={runFeedNow}>
                    <input type="hidden" name="feedId" value={f.id} />
                    <button disabled={f.running} className="rounded-md border border-zinc-300 px-2 py-1 text-xs hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800">Run now</button>
                  </form>
                </td>
              </tr>
            ))}</tbody>
          </table></TableWrap>
          <p className="mt-2 text-xs text-zinc-500">
            Schedules, URLs and the on/off switch live in <Link href="/settings">Settings</Link> under feeds. Requests to one site are at least 3 seconds apart, so the recall and complaint pulls take about 10 minutes each and run in the background. Reload this page to see progress. Three failures in a row shows a red banner on Today.
          </p>
        </Card>
        <Card title="Jobs">
          {jobs.length ? (
            <TableWrap><table><thead><tr><th>Job</th><th>Started (Pacific)</th><th className="text-right">Took</th><th>Status</th><th>Message</th></tr></thead>
              <tbody>{jobs.map((j) => <tr key={j.id}><td className="whitespace-nowrap">{j.job}</td><td className="whitespace-nowrap">{formatPacific(j.startedAt)}</td><td className="text-right tabular-nums">{j.durationMs == null ? "" : `${Math.round(j.durationMs / 1000)}s`}</td><td><Badge tone={j.status === "ok" ? "green" : j.status === "failed" ? "red" : "blue"}>{j.status}</Badge></td><td className="max-w-xs text-xs text-zinc-500">{j.error ?? ""}</td></tr>)}</tbody></table></TableWrap>
          ) : <Empty>No jobs have run yet. The first feed check happens about 20 seconds after Buyer Desk starts.</Empty>}
        </Card>
        <Card title="Catalog change log">
          <TableWrap><table><thead><tr><th>Loaded (Pacific)</th><th>Make</th><th>Version</th><th>File</th><th className="text-right">Rows</th></tr></thead>
            <tbody>{versions.map((v) => <tr key={v.id}><td className="whitespace-nowrap">{formatPacific(v.loadedAt)}</td><td>{v.make}</td><td>{v.version}</td><td>{v.sourceFile}</td><td className="text-right tabular-nums">{v.rowCount}</td></tr>)}</tbody></table></TableWrap>
        </Card>
        <Card title="Backups">
          {backups.length ? <ul className="text-sm">{backups.map((b) => <li key={b.id}>{formatPacific(b.takenAt)}: {b.path}</li>)}</ul> : <Empty>No backups yet. Stop Buyer Desk once and a backup is saved automatically.</Empty>}
        </Card>
        <Card title="Probe results">
          {probes.length ? (
            <ul className="text-sm">{probes.map((p) => <li key={p.id}>{formatPacific(p.ranAt)}: {p.probe} <Badge tone={p.ok ? "green" : "red"}>{p.ok ? "ok" : "failed"}</Badge> {p.summary}</li>)}</ul>
          ) : <Empty>Raw probe answers live in data/probes on the drive (run `pnpm probe` from the BuyerDesk folder). Each feed was probed on 2026-12-13 before it was built.</Empty>}
        </Card>
        <NotStarted title="Crawl health and review queue" phase="Phase 5">Per-site crawl status, blocked list with reasons, and rows waiting for your approval.</NotStarted>
      </div>
    </>
  );
}
