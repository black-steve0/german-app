import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { z } from "zod";
import { Panel } from "@/components/AppShell";
import { Runner } from "@/components/Runner";
import { LESSONS, meaningQuestion, shuffle, spellQuestion, type Exercise } from "@/lib/content";
import { addXP, useDB } from "@/lib/store";

const TYPES = ["mixed", "mc", "fill", "spell", "order", "match"] as const;
const NAMES: Record<(typeof TYPES)[number], string> = { mixed: "Mixed", mc: "Multiple choice", fill: "Fill the blank", spell: "Spelling", order: "Sentence order", match: "Matching" };

export const Route = createFileRoute("/practice")({
  validateSearch: z.object({ type: z.enum(TYPES).optional().catch(undefined) }),
  head: () => ({
    meta: [
      { title: "Practice drills · Sprachweg" },
      { name: "description", content: "German drills: spelling, fill in the blank, multiple choice, sentence ordering and vocab matching." },
      { property: "og:title", content: "Practice drills · Sprachweg" },
      { property: "og:description", content: "Short German drills built from the lessons you've studied." },
    ],
  }),
  component: Practice,
});

function Practice() {
  const { type = "mixed" } = Route.useSearch();
  const db = useDB();
  const [run, setRun] = useState(0);
  const [result, setResult] = useState<string | null>(null);

  const pool = useMemo(() => {
    const done = LESSONS.filter((l) => db.completed[l.id]);
    return done.length ? done : LESSONS.slice(0, 2);
  }, [db.completed]);

  const items = useMemo(() => {
    const ids = pool.flatMap((l) => [...l.vocab.map((_, i) => `${l.id}:v:${i}`)]);
    const pids = pool.flatMap((l) => l.phrases.map((_, i) => `${l.id}:p:${i}`));
    const gen: Record<Exclude<(typeof TYPES)[number], "mixed">, () => Exercise[]> = {
      mc: () => shuffle([...ids, ...pids]).slice(0, 8).map((id) => meaningQuestion(id)!),
      spell: () => shuffle(ids).slice(0, 8).map((id) => spellQuestion(id)!),
      fill: () => shuffle(pool.flatMap((l) => l.extra.filter((e) => e.type === "fill"))).slice(0, 8),
      order: () =>
        shuffle([
          ...pool.flatMap((l) => l.extra.filter((e) => e.type === "order")),
          ...pool.flatMap((l) => l.phrases.filter((p) => p.de.split(" ").length >= 3).map((p) => ({ type: "order", words: p.de.split(" "), en: p.en }) as Exercise)),
        ]).slice(0, 8),
      match: () =>
        Array.from({ length: 4 }, () => ({ type: "match", pairs: shuffle(pool.flatMap((l) => l.vocab)).slice(0, 5).map((v) => [v.de, v.en] as [string, string]) }) as Exercise),
    };
    const list = type === "mixed" ? shuffle([...gen.mc().slice(0, 3), ...gen.spell().slice(0, 2), ...gen.fill().slice(0, 2), ...gen.order().slice(0, 2), ...gen.match().slice(0, 1)]) : gen[type]();
    return list.map((ex) => ({ ex }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, run, pool]);

  return (
    <div className="grid grid-cols-12 gap-5">
      <Panel className="col-span-12 lg:col-span-4">
        <div className="eyebrow">Practice</div>
        <h1 className="mt-2 font-display text-[30px] font-semibold">Übungen</h1>
        <p className="mt-2 text-[13px] text-muted-foreground">
          Built from {Object.keys(db.completed).length ? "the lessons you've completed" : "the first A1 lessons"}. Words you've already learned are also scheduled for review when you answer.
        </p>
        <div className="mt-5 flex flex-col gap-1.5">
          {TYPES.map((t) => (
            <Link key={t} to="/practice" search={{ type: t }} onClick={() => setResult(null)} className={`rounded-xl px-4 py-2.5 text-[13px] font-medium ${t === type ? "bg-primary/15 text-primary" : "bg-muted hover:bg-primary/10"}`}>
              {NAMES[t]}
            </Link>
          ))}
        </div>
      </Panel>
      <Panel className="col-span-12 p-8 lg:col-span-8" delay={80}>
        {result ? (
          <div className="py-8 text-center">
            <div className="eyebrow text-sea">Fertig</div>
            <div className="mt-3 font-display text-[56px] font-semibold leading-none">{result}</div>
            <button className="btn-ink mt-7" onClick={() => { setResult(null); setRun((r) => r + 1); }}>Another round</button>
          </div>
        ) : items.length ? (
          <Runner key={`${type}-${run}`} items={items} onFinish={(c, t) => { addXP(c * 2); setResult(`${c}/${t}`); }} />
        ) : (
          <p className="text-muted-foreground">Nothing to practise here yet.</p>
        )}
      </Panel>
    </div>
  );
}
