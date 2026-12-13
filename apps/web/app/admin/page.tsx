import { desc } from "drizzle-orm";
import { formatPacific } from "@bd/core";
import { db, s } from "@/lib/db";
import { PageHeader, Card, Empty, TableWrap, NotStarted } from "@/components/ui";

export default function AdminPage() {
  const feeds = db().select().from(s.feedStatus).all();
  const jobs = db().select().from(s.jobRuns).orderBy(desc(s.jobRuns.startedAt)).limit(20).all();
  const versions = db().select().from(s.catalogVersions).orderBy(desc(s.catalogVersions.loadedAt)).all();
  const backups = db().select().from(s.backups).orderBy(desc(s.backups.takenAt)).limit(14).all();
  return (
    <>
      <PageHeader title="Admin" lead="Health of jobs, feeds, the catalog and backups." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Catalog change log">
          <TableWrap><table><thead><tr><th>Loaded (Pacific)</th><th>Make</th><th>Version</th><th>File</th><th className="text-right">Rows</th></tr></thead>
            <tbody>{versions.map((v) => <tr key={v.id}><td className="whitespace-nowrap">{formatPacific(v.loadedAt)}</td><td>{v.make}</td><td>{v.version}</td><td>{v.sourceFile}</td><td className="text-right tabular-nums">{v.rowCount}</td></tr>)}</tbody></table></TableWrap>
        </Card>
        <Card title="Backups">
          {backups.length ? <ul className="text-sm">{backups.map((b) => <li key={b.id}>{formatPacific(b.takenAt)}: {b.path}</li>)}</ul> : <Empty>No backups yet. Stop Buyer Desk once and a backup is saved automatically.</Empty>}
        </Card>
        <Card title="Feed health">
          <TableWrap><table><thead><tr><th>Feed</th><th>Last success</th><th className="text-right">Failures in a row</th></tr></thead>
            <tbody>{feeds.map((f) => <tr key={f.id}><td>{f.feedId}</td><td>{f.lastSuccessAt ? formatPacific(f.lastSuccessAt) : "Never (not connected)"}</td><td className="text-right">{f.consecutiveFailures}</td></tr>)}</tbody></table></TableWrap>
        </Card>
        <Card title="Jobs">{jobs.length ? null : <Empty>No scheduled jobs yet. The morning brief job arrives in Phase 1.</Empty>}</Card>
        <NotStarted title="Probe results" phase="Phase 1">Each feed is probed and its raw answer saved before any code depends on it.</NotStarted>
        <NotStarted title="Crawl health and review queue" phase="Phase 5">Per-site crawl status, blocked list with reasons, and rows waiting for your approval.</NotStarted>
      </div>
    </>
  );
}
