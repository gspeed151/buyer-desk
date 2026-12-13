import { asc } from "drizzle-orm";
import { db, s } from "@/lib/db";
import { Card, PageHeader, Badge, NotStarted } from "@/components/ui";

export const metadata = { title: "Learn" };

export default function LearnPage() {
  const links = db().select().from(s.libraryLinks).orderBy(asc(s.libraryLinks.topic)).all();
  const qs = db().select().from(s.quizQuestions).all();
  const topics = [...new Set(links.map((l) => l.topic))];
  return (
    <>
      <PageHeader title="Learn" lead="Library links and the daily quiz. Links only, no copied text." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Library">
          {topics.map((t) => (
            <div key={t} className="mb-3">
              <h3 className="text-sm font-medium">{t}</h3>
              <ul className="mt-1 space-y-0.5 text-sm">{links.filter((l) => l.topic === t).map((l) => (
                <li key={l.id}>{l.url ? <a href={l.url} target="_blank" rel="noreferrer" className="text-sky-700 underline dark:text-sky-400">{l.title}</a> : l.title} <Badge tone="gray">{l.type}</Badge></li>
              ))}</ul>
            </div>
          ))}
        </Card>
        <Card title={`Question bank (${qs.length})`}>
          <p className="mb-2 text-sm text-zinc-600 dark:text-zinc-400">Only verified questions go into the daily quiz. These 10 are builder-written examples for you to review.</p>
          <ol className="list-inside list-decimal space-y-1.5 text-sm">{qs.map((q) => (
            <li key={q.id}>{q.question} <Badge tone="violet">{q.topic}</Badge> {q.isExample && <Badge tone="gray">example</Badge>}</li>
          ))}</ol>
        </Card>
      </div>
      <div className="mt-4"><NotStarted title="Daily 10-question quiz with streaks" phase="Phase 2">Missed questions come back in 1, 3, then 7 days.</NotStarted></div>
    </>
  );
}
