import Link from "next/link";
import { notFound } from "next/navigation";
import { sql } from "drizzle-orm";
import { db, s } from "@/lib/db";
import { PageHeader, NotStarted, Card } from "@/components/ui";
import { LR_TABS } from "../tabs";

export default async function LotRadarTab({ params }: { params: Promise<{ tab: string }> }) {
  const { tab } = await params;
  const t = LR_TABS.find((x) => x.key === tab);
  if (!t) notFound();
  const sold = db().select({ n: sql<number>`count(*)` }).from(s.vehiclesSold).get()!.n;
  const brands = db().select().from(s.brandConfigs).all();
  return (
    <>
      <PageHeader title="LotRadar" lead="Your earlier LotRadar build, now inside Buyer Desk. Every part is waiting on store files or later phases." />
      <div className="no-print mb-4 flex flex-wrap gap-2">
        {LR_TABS.map((x) => (
          <Link key={x.key} href={`/lotradar/${x.key}`} aria-current={x.key === tab ? "page" : undefined}
            className={`rounded-full border px-3 py-1 text-sm no-underline ${x.key === tab ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900" : "border-zinc-300 dark:border-zinc-700"}`}>{x.label}</Link>
        ))}
      </div>
      <NotStarted title={t.label} phase={t.phase} href="/settings/connections">{t.text}</NotStarted>
      {tab === "fast-movers" && <Card className="mt-4"><p className="text-sm">{sold} practice sold rows are already in the database, ready for when the scoring math is built.</p></Card>}
      {tab === "brand-tracker" && (
        <Card title="Brand configs" className="mt-4">
          <ul className="text-sm">{brands.map((b) => <li key={b.id}>{b.name}: {b.enabled ? "on" : "off"}</li>)}</ul>
        </Card>
      )}
    </>
  );
}
