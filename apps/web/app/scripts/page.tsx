import { db, s, getSettings } from "@/lib/db";
import { lintCopy } from "@bd/core";
import { Card, PageHeader, Badge, NotStarted } from "@/components/ui";
import { CopyButton } from "@/components/copy-button";

export const metadata = { title: "Scripts" };

const TYPE: Record<string, string> = { first_text: "First text", follow_up_text: "Follow-up text", voicemail: "Voicemail", video_script: "Video script", visit_confirmation: "Visit confirmation", handoff_note: "Handoff note" };

export default function ScriptsPage() {
  const lint = getSettings().value.scriptsLint;
  const templates = db().select().from(s.templates).all();
  return (
    <>
      <PageHeader title="Scripts" lead="Templates you copy and send from your own phone. Buyer Desk never sends anything." />
      <div className="grid gap-4 md:grid-cols-2">
        {templates.map((t) => {
          const hits = lintCopy(t.body, lint);
          return (
            <Card key={t.id} title={TYPE[t.type]} right={<div className="flex gap-1">{t.isExample && <Badge tone="violet">Example, edit before use</Badge>}<Badge tone={hits.length ? "red" : "green"}>{hits.length ? `Lint: ${hits.map((h) => h.match).join(", ")}` : "Lint passed"}</Badge></div>}>
              <h3 className="font-medium">{t.title}</h3>
              <p className="mt-2 whitespace-pre-wrap rounded bg-zinc-50 p-3 text-sm dark:bg-zinc-950">{t.body}</p>
              <div className="mt-2"><CopyButton text={t.body} /></div>
            </Card>
          );
        })}
      </div>
      <div className="mt-4"><NotStarted title="Template editor and variable fill-in" phase="Phase 2">Edit templates, fill in variables like the vehicle and times, and lint before copying.</NotStarted></div>
    </>
  );
}
