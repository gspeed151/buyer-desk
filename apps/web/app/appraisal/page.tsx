import { asc, desc, eq } from "drizzle-orm";
import { formatCents } from "@bd/core";
import { db, s, getSettings } from "@/lib/db";
import { fmtDate, today } from "@/lib/dates";
import { Card, PageHeader, Badge, SeverityBadge, StatusBadge, Empty, NotStarted } from "@/components/ui";
import Link from "next/link";
import { PrintButton } from "@/components/print-button";

export const metadata = { title: "Appraisal" };

const SECTIONS = ["Paperwork and identity", "History report", "Walk-around", "Cold start", "Fluids", "Scan tool", "Test drive", "Recalls", "Known issues", "Numbers"];
const RESULT: Record<string, { tone: "green" | "amber" | "red" | "gray"; label: string }> = {
  pass: { tone: "green", label: "PASS" }, flag: { tone: "amber", label: "FLAG" }, walk_away: { tone: "red", label: "WALK-AWAY" }, todo: { tone: "gray", label: "To do" },
};

export default function AppraisalPage() {
  const practice = !getSettings().value.general.storeAiApproved;
  const c = db().select().from(s.cases).where(eq(s.cases.isPractice, practice)).orderBy(desc(s.cases.createdAt)).get();
  const rules = db().select().from(s.walkawayRules).orderBy(asc(s.walkawayRules.sortOrder)).all();
  if (!c) return (<><PageHeader title="Appraisal"><Link href="/appraisal/printout" className="no-print text-sm">VIN decoder and pre-appraisal sheet</Link></PageHeader><Empty>No cases yet.</Empty></>);
  const items = db().select().from(s.caseItems).where(eq(s.caseItems.caseId, c.id)).all();
  const issues = db().select().from(s.knownIssues).all().filter((i) => i.models.includes(c.model) && i.yearFrom <= c.year && c.year <= i.yearTo);
  const walk = items.find((i) => i.result === "walk_away");
  const expired = c.offerExpiresOn && c.offerExpiresOn < today();

  return (
    <>
      <PageHeader title="Appraisal" lead="One case per car. Each clue gets PASS, FLAG or WALK-AWAY. Any walk-away turns the case red.">
        <Link href="/appraisal/printout" className="no-print rounded-md bg-zinc-900 px-3 py-1.5 text-sm text-white no-underline dark:bg-zinc-100 dark:text-zinc-900">VIN decoder and pre-appraisal sheet</Link>
        <PrintButton label="Print case sheet" />
      </PageHeader>
      <Card className={walk ? "border-red-400" : ""}>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-semibold">{c.label}: {c.year} {c.make} {c.model} {c.trim}</h2>
          <Badge tone="gray">{c.status}</Badge>
          {c.isPractice && <Badge tone="amber">Practice case</Badge>}
        </div>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{c.miles?.toLocaleString()} miles · Offer {formatCents(c.offerCents)} · expires {fmtDate(c.offerExpiresOn)} {expired && <Badge tone="red">Expired</Badge>}</p>
        {walk && <p className="mt-2 rounded bg-red-100 p-2 text-sm text-red-900 dark:bg-red-950 dark:text-red-200">Walk-away rule hit: {walk.item}</p>}
      </Card>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {SECTIONS.map((name, idx) => {
          const n = idx + 1;
          const its = items.filter((i) => i.section === n);
          return (
            <Card key={n} title={`${n}. ${name}`}>
              {n === 8 ? (
                <div className="text-sm">
                  <p className="text-zinc-600 dark:text-zinc-400">Build a sheet on the <Link href="/appraisal/printout" className="text-sky-700 underline dark:text-sky-400">VIN decoder</Link> to see the recall campaigns for this year and model.</p>
                  <a href="https://www.nhtsa.gov/recalls" target="_blank" rel="noreferrer" className="mt-1 inline-block text-sky-700 underline dark:text-sky-400">Check this VIN on the NHTSA lookup</a>
                  {its.map((i) => <div key={i.id} className="mt-2 flex items-center justify-between gap-2"><span>{i.item}</span><Badge tone={RESULT[i.result].tone}>{RESULT[i.result].label}</Badge></div>)}
                </div>
              ) : n === 9 ? (
                issues.length ? (
                  <ul className="space-y-2 text-sm">{issues.map((i) => (
                    <li key={i.id}><div className="flex flex-wrap items-center gap-2"><SeverityBadge s={i.severity} /><StatusBadge s={i.status} /><span className="font-medium">{i.component}</span></div><p className="mt-0.5 text-zinc-600 dark:text-zinc-400">Check: {i.howToCheck}</p></li>
                  ))}</ul>
                ) : <Empty>No catalog issues for a {c.year} {c.model}.</Empty>
              ) : n === 10 ? (
                <dl className="grid grid-cols-2 gap-1 text-sm">
                  <dt className="text-zinc-500">Offer</dt><dd className="tabular-nums">{formatCents(c.offerCents)}</dd>
                  <dt className="text-zinc-500">Expected retail</dt><dd>Phase 2</dd>
                  <dt className="text-zinc-500">Max buy</dt><dd>Phase 4 formula</dd>
                  <dt className="text-zinc-500">Verdict</dt><dd>{c.verdict ?? "Open"}</dd>
                </dl>
              ) : its.length ? (
                <ul className="space-y-1.5 text-sm">{its.map((i) => (
                  <li key={i.id} className="flex items-start justify-between gap-2"><span>{i.item}{i.note && <span className="block text-xs text-zinc-500">{i.note}</span>}</span><Badge tone={RESULT[i.result].tone}>{RESULT[i.result].label}</Badge></li>
                ))}</ul>
              ) : <Empty>No items yet.</Empty>}
            </Card>
          );
        })}
      </div>

      <Card title="Walk-away rules (editable in Phase 2)" className="mt-4">
        <ul className="space-y-1 text-sm">{rules.map((r) => <li key={r.id}><strong>{r.rule}.</strong> <span className="text-zinc-600 dark:text-zinc-400">Better move: {r.betterMove}</span></li>)}</ul>
      </Card>
      <div className="no-print mt-4"><NotStarted title="New case, photo uploads and scoring" phase="Phase 2">Start a case, tap PASS, FLAG or WALK-AWAY on each clue, and attach photos stored on the drive.</NotStarted></div>
    </>
  );
}
