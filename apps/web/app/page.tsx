import Link from "next/link";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { formatPct } from "@bd/core";
import { cpiChange, nhtsaDateToIso } from "@bd/feeds";
import { db, s, getSettings } from "@/lib/db";
import { feedHealth, feedById } from "@/lib/feeds";
import { today, mondayOf, addDays, fmtDate } from "@/lib/dates";
import { Card, PageHeader, Stat, Badge, Empty, Updated } from "@/components/ui";
import { bumpCounter } from "./actions";

export const metadata = { title: "Today" };

export default function TodayPage() {
  const st = getSettings().value;
  const practice = !st.general.storeAiApproved;
  const d = today();
  const weekStart = mondayOf(d);
  const week = db()
    .select({ buys: sql<number>`coalesce(sum(${s.dailyCounts.buys}),0)`, leads: sql<number>`coalesce(sum(${s.dailyCounts.leadsAnswered}),0)`, flipped: sql<number>`coalesce(sum(${s.dailyCounts.flipped}),0)` })
    .from(s.dailyCounts)
    .where(and(gte(s.dailyCounts.day, weekStart), eq(s.dailyCounts.isPractice, practice)))
    .get()!;
  const since = addDays(d, -30);
  const last30 = db().select().from(s.buys).where(and(gte(s.buys.buyDate, since), eq(s.buys.isPractice, practice))).all();
  const flips = last30.filter((b) => b.disposition === "retail_lot").length;
  const flipRate = last30.length ? flips / last30.length : null;
  const wins = db().select().from(s.wins).where(eq(s.wins.isPractice, practice)).orderBy(desc(s.wins.happenedOn)).limit(3).all();
  const releaseToday = db().select().from(s.releaseCalendar).where(eq(s.releaseCalendar.releaseDate, d)).get();
  const nextRelease = db().select().from(s.releaseCalendar).where(gte(s.releaseCalendar.releaseDate, d)).orderBy(s.releaseCalendar.releaseDate).get();
  const verifiedQuiz = db().select({ n: sql<number>`count(*)` }).from(s.quizQuestions).where(eq(s.quizQuestions.verified, true)).get()!.n;

  // Feeds: what came in since yesterday (public data, fine in practice mode)
  const health = feedHealth();
  const failing = health.filter((h) => h.enabled && h.consecutiveFailures >= 3);
  const newsFeed = feedById(health, "nissan-usa-news");
  const recallFeed = feedById(health, "nhtsa-recalls");
  const fredFeed = feedById(health, "fred-cpi");
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
  const news = db().select().from(s.newsItems).orderBy(desc(s.newsItems.publishedAt)).limit(40).all().filter((n) => (n.publishedAt ?? n.createdAt) >= weekAgo).slice(0, 5);
  const recentRecalls = db().select().from(s.recalls).all()
    .map((r) => ({ ...r, iso: nhtsaDateToIso(r.reportReceivedDate) }))
    .filter((r) => r.iso && r.iso >= addDays(d, -60))
    .sort((a, b) => b.iso!.localeCompare(a.iso!)).slice(0, 5);
  const cpi = cpiChange(db().select().from(s.cpiPoints).where(eq(s.cpiPoints.isPractice, false)).all().map((p) => ({ seriesId: p.seriesId, period: p.period, value: p.value })));

  // One next step: first rule that is true (editable rule list arrives in Phase 1)
  const nextStep = releaseToday
    ? { text: "The Manheim index comes out today. Read the headline and type the reading into Market Pulse.", href: "/market" }
    : verifiedQuiz === 0
      ? { text: "Read three RED known issues for the model you see most, so you know what to check on the lot.", href: "/nissan" }
      : { text: "Take today's 10-question quiz.", href: "/learn" };

  const tiles = [
    { key: "buys", label: "Buys this week", value: week.buys, goal: st.goals.buysPerWeek },
    { key: "leadsAnswered", label: "Leads answered this week", value: week.leads, goal: st.goals.leadsAnsweredPerWeek },
    { key: "flipped", label: "Cars flipped this week", value: week.flipped, goal: st.goals.flipsPerWeek },
  ];

  return (
    <>
      <PageHeader title="Today" lead={`${fmtDate(d)}. Start with the next step, then log as you go.`} />
      {failing.length > 0 && (
        <div role="alert" className="mb-4 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          <strong>{failing.map((f) => f.label).join(", ")}</strong> {failing.length === 1 ? "has" : "have"} failed three or more times in a row. The pages still work from the last good pull. <Link href="/admin" className="underline">See Admin</Link> for the message.
        </div>
      )}
      <Card className="mb-6 border-sky-300 bg-sky-50 dark:border-sky-900 dark:bg-sky-950/40">
        <div className="text-xs font-semibold uppercase tracking-wide text-sky-800 dark:text-sky-300">Your next step (10 minutes or less)</div>
        <p className="mt-1 text-lg">{nextStep.text}</p>
        <Link href={nextStep.href} className="mt-2 inline-block text-sm text-sky-800 underline dark:text-sky-300">Go</Link>
      </Card>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {tiles.map((t) => (
          <Card key={t.key}>
            <Stat label={t.label} value={t.value} sub={`Goal ${t.goal}`} />
            <form action={bumpCounter} className="mt-3">
              <input type="hidden" name="key" value={t.key} />
              <button className="no-print rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900" aria-label={`Add one to ${t.label}`}>+1</button>
            </form>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Flip rate, last 30 days">
          <Stat label="Flipped / bought" value={flipRate == null ? "None yet" : formatPct(flipRate)} sub={`${flips} of ${last30.length} buys went to the retail lot. Goal ${formatPct(st.goals.flipRateGoal)}.`} />
        </Card>
        <Card title="Market pulse">
          {nextRelease ? (
            <p className="text-sm">Next Manheim index release: <strong>{fmtDate(nextRelease.releaseDate)}</strong> ({nextRelease.kind === "full_month" ? "full month" : "mid-month, tentative"}), 6 a.m. Pacific.</p>
          ) : (
            <Empty>No release dates loaded past 2026. Add the 2027 schedule when Cox publishes it.</Empty>
          )}
        </Card>
        <Card title="Quiz">
          <p className="text-sm">The daily quiz only uses verified questions. You have <strong>{verifiedQuiz}</strong> verified and 10 examples waiting for review in Learn.</p>
        </Card>
      </div>

      <h2 className="mb-3 mt-8 text-sm font-semibold uppercase tracking-wide text-zinc-500">New this week</h2>
      <div className="grid gap-4 md:grid-cols-3">
        <Card title="Nissan news" right={<Updated at={newsFeed.lastSuccessAt} stale={newsFeed.stale} enabled={newsFeed.enabled} failures={newsFeed.consecutiveFailures} />}>
          {news.length ? (
            <ul className="space-y-2 text-sm">{news.map((n) => (
              <li key={n.id}><a href={n.url} target="_blank" rel="noreferrer" className="text-sky-700 underline dark:text-sky-400">{n.title}</a><div className="text-xs text-zinc-500">{fmtDate(n.publishedAt)}{(n.tags ?? []).filter((x) => x.startsWith("model:")).map((x) => <Badge key={x} tone="blue">{x.slice(6)}</Badge>)}</div></li>
            ))}</ul>
          ) : <Empty>{newsFeed.lastSuccessAt ? "Nothing new from the Nissan USA newsroom in the last 7 days." : "Headlines show here after the first pull (about 20 seconds after start, if Wi-Fi is on)."}</Empty>}
          <Link href="/nissan?tab=feeds" className="mt-2 inline-block text-xs text-sky-700 underline dark:text-sky-400">All news</Link>
        </Card>
        <Card title="New Nissan recalls" right={<Updated at={recallFeed.lastSuccessAt} stale={recallFeed.stale} enabled={recallFeed.enabled} failures={recallFeed.consecutiveFailures} />}>
          {recentRecalls.length ? (
            <ul className="space-y-2 text-sm">{recentRecalls.map((r) => (
              <li key={r.id}><span className="font-medium">{r.modelYear} {r.model}</span>: {r.component ?? "component not listed"}<div className="text-xs text-zinc-500">{fmtDate(r.iso)} · {r.campaignNumber}{r.parkIt && <Badge tone="red">Park it</Badge>}</div></li>
            ))}</ul>
          ) : <Empty>{recallFeed.lastSuccessAt ? "No recall campaigns filed in the last 60 days for the catalog models." : "Recalls for every catalog model from the last 15 years show here after the first daily pull (about 10 minutes)."}</Empty>}
          <Link href="/nissan?tab=feeds" className="mt-2 inline-block text-xs text-sky-700 underline dark:text-sky-400">All recalls</Link>
        </Card>
        <Card title="Used car price index" right={<Updated at={fredFeed.lastSuccessAt} stale={fredFeed.stale} enabled={fredFeed.enabled} failures={fredFeed.consecutiveFailures} />}>
          {cpi ? (
            <Stat label={`Used cars and trucks CPI, ${cpi.latest.period}`} value={cpi.latest.value.toFixed(1)} sub={`${cpi.mom == null ? "" : `${formatPct(cpi.mom, 1)} vs last month. `}${cpi.yoy == null ? "" : `${formatPct(cpi.yoy, 1)} vs a year ago.`} Source: FRED ${cpi.latest.seriesId}.`} />
          ) : <Empty>The St. Louis Fed index shows here after the first pull.</Empty>}
          <Link href="/market" className="mt-2 inline-block text-xs text-sky-700 underline dark:text-sky-400">Market Pulse</Link>
        </Card>
      </div>

      <Card title="Recent wins" className="mt-6">
        {wins.length ? (
          <ul className="space-y-2">
            {wins.map((w) => (
              <li key={w.id} className="flex gap-3 text-sm"><Badge tone="green">{fmtDate(w.happenedOn)}</Badge><span>{w.text}</span></li>
            ))}
          </ul>
        ) : <Empty>No wins logged yet. A right walk-away counts.</Empty>}
      </Card>
    </>
  );
}
