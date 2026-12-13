import { desc, eq } from "drizzle-orm";
import { formatCents, formatPct } from "@bd/core";
import { db, s, getSettings } from "@/lib/db";
import { today, fmtDate } from "@/lib/dates";
import { Card, PageHeader, Badge, TableWrap, Stat } from "@/components/ui";

export const metadata = { title: "My Buys" };

const SOURCE: Record<string, string> = { kbb_ico: "KBB ICO", kbb_estimate: "KBB estimate", store_campaign: "Store campaign", street: "Street", service_drive: "Service drive", trade_attempt: "Trade attempt", unknown: "Unknown" };

export default function BuysPage() {
  const practice = !getSettings().value.general.storeAiApproved;
  const buys = db().select().from(s.buys).where(eq(s.buys.isPractice, practice)).orderBy(desc(s.buys.buyDate)).all();
  const weeks = db().select().from(s.funnelWeeks).where(eq(s.funnelWeeks.isPractice, practice)).orderBy(desc(s.funnelWeeks.weekStart)).all();
  const reasons = db().select().from(s.lostReasons).where(eq(s.lostReasons.isPractice, practice)).all();
  const d = today();
  const latest = weeks[0];
  const stages: [string, keyof typeof latest][] = [["Assigned", "uniqueAssigned"], ["Contacted", "contacted"], ["Booked", "booked"], ["Shown", "shown"], ["Appraised", "appraised"], ["Approved", "approved"], ["Purchased", "purchased"]];
  const reasonTotals = Object.entries(reasons.reduce<Record<string, number>>((a, r) => ((a[r.reason] = (a[r.reason] ?? 0) + r.count), a), {})).sort((a, b) => b[1] - a[1]);
  const totalLeads = weeks.reduce((a, w) => a + w.uniqueAssigned, 0), totalBought = weeks.reduce((a, w) => a + w.purchased, 0);

  return (
    <>
      <PageHeader title="My Buys" lead="Buy log and lead funnel. Leads are labels like Lead 0142, never a name." />
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <Card><Stat label="Buys logged (6 weeks)" value={buys.length} /></Card>
        <Card><Stat label="Conversion (6 weeks)" value={totalLeads ? formatPct(totalBought / totalLeads, 1) : "None"} sub={`${totalBought} bought from ${totalLeads} unique leads`} /></Card>
        <Card><Stat label="Leads needed for 12 buys" value={totalLeads ? formatPct(12 / (totalLeads / weeks.length * 4.33), 1) : "None"} sub="Required conversion at your monthly lead pace. A scenario, not a benchmark." /></Card>
      </div>
      {latest && (
        <Card title={`Funnel, week of ${fmtDate(latest.weekStart)}`} className="mb-4">
          <div className="space-y-1.5">
            {stages.map(([label, key]) => {
              const v = latest[key] as number;
              return (
                <div key={label} className="flex items-center gap-3 text-sm">
                  <span className="w-24 shrink-0 text-zinc-500">{label}</span>
                  <div className="h-5 flex-1 rounded bg-zinc-100 dark:bg-zinc-800"><div className="h-5 rounded bg-sky-600" style={{ width: `${(v / latest.uniqueAssigned) * 100}%` }} /></div>
                  <span className="w-10 text-right tabular-nums">{v}</span>
                </div>
              );
            })}
          </div>
          <div className="mt-3 text-sm"><span className="text-zinc-500">Top lost-buy reasons: </span>{reasonTotals.slice(0, 3).map(([r, n]) => `${r} (${n})`).join(", ")}</div>
          <p className="mt-1 text-xs text-zinc-500">Funnel entry form and weekly review arrive in Phase 2.</p>
        </Card>
      )}
      <Card title="Buy log">
        <TableWrap><table>
          <thead><tr><th>Date</th><th>Lead</th><th>Source</th><th>Vehicle</th><th className="text-right">Miles</th><th className="text-right">Offer</th><th className="text-right">Paid</th><th>Disposition</th><th className="text-right">Days</th><th className="text-right">Front gross</th></tr></thead>
          <tbody>{buys.map((b) => {
            const expired = b.source === "kbb_ico" && b.offerExpiresOn && b.offerExpiresOn < d && b.disposition === "pending";
            return (
              <tr key={b.id}>
                <td className="whitespace-nowrap">{fmtDate(b.buyDate)}</td><td className="whitespace-nowrap font-mono text-xs">{b.leadLabel}</td>
                <td className="whitespace-nowrap">{SOURCE[b.source]} {expired && <Badge tone="red">Offer expired</Badge>}</td>
                <td>{b.year} {b.model} {b.trim}</td><td className="text-right tabular-nums">{b.miles?.toLocaleString()}</td>
                <td className="text-right tabular-nums">{formatCents(b.offerCents)}</td><td className="text-right tabular-nums">{formatCents(b.paidCents)}</td>
                <td><Badge tone={b.disposition === "retail_lot" ? "green" : b.disposition === "wholesale" ? "gray" : "amber"}>{b.disposition.replace("_", " ")}</Badge></td>
                <td className="text-right tabular-nums">{b.daysToSale ?? ""}</td><td className="text-right tabular-nums">{formatCents(b.frontGrossCents)}</td>
              </tr>
            );
          })}</tbody>
        </table></TableWrap>
      </Card>
    </>
  );
}
