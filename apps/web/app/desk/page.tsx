import { asc } from "drizzle-orm";
import { db, s } from "@/lib/db";
import { Card, PageHeader, Badge } from "@/components/ui";

export const metadata = { title: "Desk Prep" };

export default function DeskPage() {
  const profile = db().select().from(s.storeProfile).all();
  const ms = db().select().from(s.milestones).orderBy(asc(s.milestones.sortOrder)).all();
  return (
    <>
      <PageHeader title="Desk Prep" lead="Earn responsibility on the desk. What you know about the store, and milestones." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Store profile">
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">{profile.map((p) => (<div key={p.id} className="contents"><dt className="text-zinc-500">{p.key}</dt><dd>{p.value} {!p.verified && <Badge tone="gray">unverified</Badge>}</dd></div>))}</dl>
        </Card>
        <Card title="Milestones">
          <ul className="space-y-3 text-sm">{ms.map((m) => (
            <li key={m.id}>
              <div className="flex justify-between"><span>{m.title}</span><span className="tabular-nums text-zinc-500">{m.progress} / {m.target ?? 1}</span></div>
              <div className="mt-1 h-2 rounded bg-zinc-100 dark:bg-zinc-800"><div className="h-2 rounded bg-emerald-600" style={{ width: `${Math.min(100, (m.progress / (m.target ?? 1)) * 100)}%` }} /></div>
            </li>
          ))}</ul>
          <p className="mt-2 text-xs text-zinc-500">A path to used-car manager, not a promised promotion.</p>
        </Card>
      </div>
    </>
  );
}
