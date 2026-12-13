import { desc } from "drizzle-orm";
import { SETTINGS_GROUP_LABELS, SETTINGS_VERSION, formatPacific, type Settings } from "@bd/core";
import { db, s, getSettings } from "@/lib/db";
import { PageHeader, Card, TableWrap, Empty } from "@/components/ui";
import { SettingsGroupForm } from "@/components/settings-form";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  const st = getSettings().value;
  const audit = db().select().from(s.settingsAudit).orderBy(desc(s.settingsAudit.createdAt)).limit(15).all();
  const groups = Object.keys(SETTINGS_GROUP_LABELS) as (keyof Settings)[];
  return (
    <>
      <PageHeader title="Settings" lead={`Every threshold, fee, rate and URL lives here, never hard-coded. Settings version ${SETTINGS_VERSION}. Money is in cents (30000 = $300) and rates are decimals (0.25 = 25%).`} />
      <div className="space-y-4">
        {groups.map((g) => (
          <Card key={g} title={SETTINGS_GROUP_LABELS[g]}>
            <SettingsGroupForm group={g} json={JSON.stringify(st[g], null, 2)} />
          </Card>
        ))}
        <Card title="Change history">
          {audit.length ? (
            <TableWrap><table><thead><tr><th>When (Pacific)</th><th>Group</th><th>By</th></tr></thead>
              <tbody>{audit.map((a) => <tr key={a.id}><td>{formatPacific(a.createdAt)}</td><td>{a.path}</td><td>{a.changedBy}</td></tr>)}</tbody></table></TableWrap>
          ) : <Empty>No changes yet.</Empty>}
        </Card>
        <Card title="Import and export">
          <a href="/api/settings/export" className="text-sm text-sky-700 underline dark:text-sky-400">Download settings as JSON</a>
          <p className="mt-1 text-xs text-zinc-500">Import from a file arrives with Phase 1.</p>
        </Card>
      </div>
    </>
  );
}
