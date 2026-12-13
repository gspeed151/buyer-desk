import { CONNECTIONS, STATUS_LABELS, type ConnectionStatus } from "@bd/feeds";
import { isFeedId } from "@bd/db";
import { feedHealth } from "@/lib/feeds";
import { PageHeader, Card, Badge, Updated, type Tone } from "@/components/ui";

export const metadata = { title: "Connections" };

const TONE: Record<ConnectionStatus, Tone> = { not_started: "gray", needs_paid_plan: "violet", needs_store_approval: "amber", not_allowed: "red", connected: "green" };
const ORDER = ["Nissan and safety", "Market", "Store data", "Dealer network", "Never"];

export default function ConnectionsPage() {
  const health = feedHealth();
  // The list lives in code (packages/feeds/src/registry.ts) so it is always current.
  // A feed counts as connected once it has pulled successfully; otherwise it keeps its planned status.
  const rows = [...CONNECTIONS].sort((a, b) => a.name.localeCompare(b.name)).map((r) => {
    const h = isFeedId(r.key) ? health.find((x) => x.id === r.key) : undefined;
    return { ...r, feed: h, status: h?.lastSuccessAt ? ("connected" as const) : r.status, plannedPhase: h?.lastSuccessAt && h.enabled ? `Runs ${h.schedule}` : r.plannedPhase };
  });
  const counts = rows.reduce<Record<string, number>>((a, r) => ((a[r.status] = (a[r.status] ?? 0) + 1), a), {});
  return (
    <>
      <PageHeader title="Connections" lead="Every outside source Buyer Desk could use, and why it is on or off. Only free public sources are connected: government safety data, Nissan press releases and the Fed's price index. No logins anywhere." />
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        {(Object.keys(STATUS_LABELS) as ConnectionStatus[]).map((k) => <Badge key={k} tone={TONE[k]}>{STATUS_LABELS[k]}: {counts[k] ?? 0}</Badge>)}
      </div>
      <div className="space-y-6">
        {ORDER.map((cat) => (
          <section key={cat}>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-zinc-500">{cat === "Never" ? "Not allowed by our rules" : cat}</h2>
            <div className="grid gap-3 md:grid-cols-2">
              {rows.filter((r) => r.category === cat).map((r) => (
                <Card key={r.key}>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-medium">{r.name}</h3>
                    <Badge tone={TONE[r.status]}>{STATUS_LABELS[r.status]}</Badge>
                    {r.plannedPhase && <Badge tone="blue">{r.plannedPhase}</Badge>}
                  </div>
                  <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{r.description}</p>
                  {r.feed && <div className="mt-1"><Updated at={r.feed.lastSuccessAt} stale={r.feed.stale} enabled={r.feed.enabled} failures={r.feed.consecutiveFailures} /></div>}
                  {r.docsUrl && <a href={r.docsUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs text-sky-700 underline dark:text-sky-400">About this source</a>}
                </Card>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
