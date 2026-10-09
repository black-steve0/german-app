import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo } from "react";
import { Panel } from "@/components/AppShell";
import { ExerciseCard } from "@/components/ExerciseCard";
import { cardItem, LESSONS } from "@/lib/content";
import { dueCards, relTime, useDB } from "@/lib/store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sprachweg — Learn German step by step" },
      { name: "description", content: "Your German path from A1 to B1: lessons, exercises, games and daily reviews, saved on your device." },
      { property: "og:title", content: "Sprachweg — Learn German step by step" },
      { property: "og:description", content: "Lessons, exercises, word games and spaced review from A1 to B1." },
    ],
  }),
  component: Home,
});

const TILES = [
  ["A", "P", "F", "E", "L"],
  ["T", "A", "N", "S", "E"],
];

function Home() {
  const navigate = useNavigate();
  const db = useDB();
  const next = LESSONS.find((l) => !db.completed[l.id]) ?? LESSONS[LESSONS.length - 1]!;
  const due = dueCards(db);
  const sample = useMemo(() => next.extra.find((e) => e.type === "fill") ?? next.extra[0]!, [next]);
  const doneCount = Object.keys(db.completed).length;

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-12 items-stretch gap-5">
        <Panel className="col-span-12 p-8 md:col-span-7" delay={60}>
          <div className="eyebrow tracking-[0.22em]">Path · A1 → B1 · {doneCount}/{LESSONS.length} done</div>
          <h1 className="mt-3 font-display text-[40px] font-semibold leading-[1.05] tracking-tight text-balance">
            <span className="inline-block animate-clip" style={{ animationDelay: "220ms" }}>Deutsch</span>{" "}
            <span className="inline-block animate-clip italic text-primary" style={{ animationDelay: "400ms" }}>lernen,</span>
            <br />
            one lesson at a time.
          </h1>
          <p className="mt-4 max-w-[46ch] text-[14px] leading-relaxed text-pretty text-muted-foreground">
            Vocabulary, grammar, reading and everyday phrases — practised in exercises and brought back by your review schedule. Everything stays on this device.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link to="/lesson/$id" params={{ id: next.id }} className="btn-ink group">
              Continue · Lesson {next.n} · {next.titleDe} <span className="transition-transform duration-200 group-hover:translate-x-1">→</span>
            </Link>
            <Link to="/practice" className="btn-ghost">Quick practice</Link>
          </div>
        </Panel>

        <Panel className="col-span-12 md:col-span-5" delay={140}>
          <div className="flex items-baseline justify-between">
            <div className="eyebrow text-sea">Due today</div>
            <div className="font-display text-[34px] font-semibold leading-none">{due.length}</div>
          </div>
          <div className="mt-4 space-y-2.5">
            {due.slice(0, 3).map((c, i) => (
              <div key={c.id} className="flex items-center justify-between rounded-xl px-3 py-2" style={{ background: `color-mix(in oklab, var(--sky) ${20 - i * 5}%, transparent)` }}>
                <span className="truncate text-[13px] font-medium">{cardItem(c.id)?.de}</span>
                <span className="ml-3 shrink-0 font-mono text-[10px] text-muted-foreground">{relTime(c.added)}</span>
              </div>
            ))}
            {due.length === 0 && (
              <p className="rounded-xl bg-sky/15 px-3 py-3 text-[13px] text-muted-foreground">
                {Object.keys(db.cards).length ? "All caught up. Neue Karten kommen morgen." : "Finish a lesson and its words land here for review."}
              </p>
            )}
          </div>
          <Link to="/review" className="mt-5 block rounded-xl border border-sea/30 bg-sea/10 px-4 py-2.5 text-center text-[12px] font-medium text-sea transition-colors duration-200 hover:bg-sea/20">
            Review cards →
          </Link>
        </Panel>
      </section>

      <section className="grid grid-cols-12 gap-5">
        <Panel className="col-span-12 md:col-span-7" delay={200}>
          <ExerciseCard
            key={next.id}
            ex={sample}
            tag={`Lesson ${next.n} · ${next.level}`}
            onDone={() => navigate({
              to: "/lesson/$id",
              params: { id: next.id },
            })}
          />
          <div className="mt-4 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
            <span className="size-1.5 animate-glow rounded-full bg-sea" /> A taste of your next lesson
          </div>
        </Panel>
        <Panel className="col-span-12 md:col-span-5" delay={260}>
          <div className="eyebrow">Wortle · A1–B1</div>
          <div className="mt-4 grid w-fit grid-cols-5 gap-1.5">
            {TILES.flatMap((row, r) =>
              row.map((ch, c) => (
                <span key={`${r}${c}`} className={`grid size-9 place-items-center rounded-[8px] font-mono text-[13px] font-medium ${r === 0 ? "bg-sky/30" : "bg-sea/25 text-sea"}`}>
                  {ch}
                </span>
              )),
            )}
          </div>
          <p className="mt-4 text-[13px] text-muted-foreground">Guess a five-letter word from your level in six tries. Played {db.games.wordle}×.</p>
          <Link to="/games/wordle" className="btn-ghost mt-4">Play Wortle →</Link>
        </Panel>
      </section>

      <section className="grid grid-cols-12 gap-5">
        <Panel className="col-span-12 md:col-span-8" delay={320}>
          <div className="eyebrow mb-4">Vocabulary drills</div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {([
              { t: "spell", n: "Buchstabieren", d: "Spell it out" },
              { t: "order", n: "Satzreihenfolge", d: "Sort the words" },
              { t: "match", n: "Vokabelpaare", d: "Match the pairs" },
            ] as const).map((x) => (
              <Link key={x.t} to="/practice" search={{ type: x.t }} className="rounded-2xl border border-frost/50 bg-sky/15 p-4 transition-colors hover:bg-sky/25">
                <div className="font-display text-[16px] font-semibold">{x.n}</div>
                <div className="mt-1 text-[12px] text-muted-foreground">{x.d}</div>
              </Link>
            ))}
          </div>
        </Panel>
        <Panel className="col-span-12 md:col-span-4" delay={380}>
          <div className="eyebrow mb-4">Games</div>
          <div className="space-y-2.5">
            {([
              { to: "/games/crossword", n: "Kreuzworträtsel", l: "Crossword" },
              { to: "/games/wordle", n: "Wortle", l: "Word guess" },
              { to: "/games/cloze", n: "Lückentext", l: "Blitz round" },
            ] as const).map((g) => (
              <Link key={g.to} to={g.to} className="flex items-center justify-between rounded-xl bg-muted px-3 py-2.5 transition-colors duration-200 hover:bg-primary/10">
                <span className="text-[13px] font-medium">{g.n}</span>
                <span className="font-mono text-[10px] text-muted-foreground">{g.l}</span>
              </Link>
            ))}
          </div>
        </Panel>
      </section>
    </div>
  );
}
