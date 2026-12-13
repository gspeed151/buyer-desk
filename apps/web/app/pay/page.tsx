import { formatCents, formatPct } from "@bd/core";
import { getSettings } from "@/lib/db";
import { Card, PageHeader, NotStarted, TableWrap } from "@/components/ui";

export const metadata = { title: "Pay" };

export default function PayPage() {
  const p = getSettings().value.pay;
  const rows: [string, string, string][] = [
    ["Front commission rate", formatPct(p.frontCommissionRate.value), p.frontCommissionRate.source],
    ["Front minimum per deal (mini)", formatCents(p.frontMinCents.value), p.frontMinCents.source],
    ["Front maximum per deal", formatCents(p.frontMaxCents.value), p.frontMaxCents.source],
    ["New pack", formatCents(p.newPackCents.value), p.newPackCents.source],
    ["Used pack", formatCents(p.usedPackCents.value), p.usedPackCents.source],
    ["Internal buyer fee", formatCents(p.internalBuyerFeeCents.value), p.internalBuyerFeeCents.source],
    ["External or auction fee", formatCents(p.externalAuctionFeeCents.value), p.externalAuctionFeeCents.source],
    ["Buy pay tiers (retro to unit 1)", p.buyTiers.value.map((t, i, a) => `${t.fromUnit}${a[i + 1] ? ` to ${a[i + 1].fromUnit - 1}` : "+"}: ${formatCents(t.centsPerBuy)}`).join("; "), p.buyTiers.source],
    ["Trade from a buy, minimum", formatCents(p.tradeFromBuyMinCents.value), p.tradeFromBuyMinCents.source],
    ["Split share", formatPct(p.splitShare.value), p.splitShare.source],
    ["Split mini", formatCents(p.splitMiniCents.value), p.splitMiniCents.source],
    ["Back end rate", formatPct(p.backEndRate.value), p.backEndRate.source],
    ["Draw (timing only, not income)", formatCents(p.drawCents.value), p.drawCents.source],
    ["Minimum wage per hour", formatCents(p.minimumWageCentsPerHour.value, { whole: false }), p.minimumWageCentsPerHour.source],
  ];
  return (
    <>
      <PageHeader title="Pay" lead="Your pay plan as editable settings. Private: never shown on anything customer-facing." />
      <div role="alert" className="mb-4 rounded-lg border border-amber-300 bg-amber-100 px-4 py-2 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">{p.banner}</div>
      <Card title="Plan values">
        <TableWrap><table>
          <thead><tr><th>Setting</th><th>Value</th><th>Source</th></tr></thead>
          <tbody>{rows.map(([k, v, src]) => <tr key={k}><td>{k}</td><td className="tabular-nums">{v}</td><td className="text-zinc-500">{src}</td></tr>)}</tbody>
        </table></TableWrap>
        <p className="mt-2 text-xs text-zinc-500">Edit these in Settings, Pay group. Every change is logged.</p>
      </Card>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <NotStarted title="Monthly pay calculator" phase="Phase 2">Buys, deals, splits and back end in, gross pay out, with the arithmetic and the assumption most likely to change the answer. Built with unit tests against the build sheet fixtures.</NotStarted>
        <NotStarted title="How to reach $10,000" phase="Phase 2">Given your buys, how much retail pay you need and the average gross per deal that implies.</NotStarted>
      </div>
    </>
  );
}
