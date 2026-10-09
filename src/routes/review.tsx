import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Panel } from "@/components/AppShell";
import { Runner } from "@/components/Runner";
import { cardItem, LEVELS, meaningQuestion, shuffle, spellQuestion, type Exercise, type Level } from "@/lib/content";
import { speak } from "@/lib/speak";
import { dueCards, reviewCard, strength, useDB, type Card } from "@/lib/store";

export const Route = createFileRoute("/review")({
  head: () => ({
    meta: [
      { title: "Review · Sprachweg" },
      { name: "description", content: "Spaced-repetition review of the German words and phrases you've learned." },
      { property: "og:title", content: "Review · Sprachweg" },
      { property: "og:description", content: "Bring back German words right before you forget them." },
    ],
  }),
  component: Review,
});

function Review() {
  const db = useDB();
  const due = dueCards(db);
  const all = Object.values(db.cards);
  const [extra, setExtra] = useState<Card[] | null>(null);
  const [filter, setFilter] = useState<Level | "all">("all");
  const [mode, setMode] = useState<Mode>("cards");
  const [session, setSession] = useState<{ items: { ex: Exercise }[]; key: number } | null>(null);
  const [result, setResult] = useState<string | null>(null);

  const queue = extra ?? due;
  const weakest = useMemo(() => [...all].sort((a, b) => a.interval - b.interval || b.lapses - a.lapses).slice(0, 10), [all]);

  return (
    <div className="grid grid-cols-12 gap-5">
      <Panel className="col-span-12 p-8 md:col-span-7">
        <div className="mb-6 flex flex-wrap gap-1.5">
          {MODES.map((m) => (
            <button key={m.id} onClick={() => { setMode(m.id); setSession(null); setResult(null); }} className={`chip px-3 py-1.5 text-[12px] ${mode === m.id ? "bg-primary/15 text-primary ring-1 ring-primary/40" : ""}`} title={m.d}>
              {m.label}
            </button>
          ))}
        </div>
        {mode !== "cards" ? (
          <ModeSession
            mode={mode}
            pool={mode === "test" ? all : (due.length ? due : weakest).slice(0, 10)}
            isDue={due.length > 0}
            hasCards={all.length > 0}
            session={session}
            result={result}
            onStart={(items) => { setResult(null); setSession({ items, key: Date.now() }); }}
            onFinish={(r) => { setSession(null); setResult(r); }}
          />
        ) : (<>
        <div className="flex items-baseline justify-between">
          <div className="eyebrow text-sea">{extra ? "Extra practice" : "Due now"}</div>
          <div className="font-display text-[34px] font-semibold leading-none">{queue.length}</div>
        </div>
        {queue[0] ? (
          <Flashcard key={queue[0].id + queue.length} card={queue[0]} onGrade={(g) => { reviewCard(queue[0]!.id, g); if (extra) setExtra(extra.slice(1)); }} />
        ) : (
          <div className="py-10 text-center">
            <p className="font-display text-[24px]">Alles erledigt!</p>
            <p className="mt-2 text-[13px] text-muted-foreground">{all.length ? "No cards are due right now." : "Complete a lesson to start your review deck."}</p>
            <div className="mt-6 flex justify-center gap-3">
              {all.length > 0 && <button className="btn-ink" onClick={() => setExtra(weakest)}>Practise weakest 10</button>}
              <Link to="/path" className="btn-ghost">Go to lessons</Link>
            </div>
          </div>
        )}
        </>)}
      </Panel>

      <Panel className="col-span-12 md:col-span-5" delay={80}>
        <div className="eyebrow">Your deck · {all.length}</div>
        <div className="mt-3 flex gap-1.5">
          {(["all", ...LEVELS] as const).map((l) => (
            <button key={l} onClick={() => setFilter(l)} className={`chip px-3 py-1 text-[11px] ${filter === l ? "bg-primary/15 text-primary" : ""}`}>{l === "all" ? "All" : l}</button>
          ))}
        </div>
        <div className="mt-4 max-h-[440px] space-y-1.5 overflow-y-auto pr-1">
          {all
            .map((c) => ({ c, it: cardItem(c.id) }))
            .filter(({ it }) => it && (filter === "all" || it.lesson.level === filter))
            .map(({ c, it }) => (
              <div key={c.id} className="flex items-center justify-between rounded-xl bg-sky/15 px-3 py-2">
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-medium">{it!.de}</div>
                  <div className="truncate text-[11px] text-muted-foreground">{it!.en}</div>
                </div>
                <div className="ml-3 flex shrink-0 gap-0.5" title="Memory strength">
                  {[1, 2, 3, 4].map((n) => (
                    <span key={n} className={`h-3 w-1.5 rounded-full ${strength(c) >= n ? "bg-sea" : "bg-muted"}`} />
                  ))}
                </div>
              </div>
            ))}
          {!all.length && <p className="text-[13px] text-muted-foreground">Empty for now.</p>}
        </div>
      </Panel>
    </div>
  );
}

function Flashcard({ card, onGrade }: { card: Card; onGrade: (g: 1 | 2 | 3 | 4) => void }) {
  const it = cardItem(card.id)!;
  const reverse = useMemo(() => card.reps > 1 && Math.random() < 0.5, [card]);
  const [shown, setShown] = useState(false);
  const front = reverse ? it.en : it.de;
  const back = reverse ? it.de : it.en;
  return (
    <div className="mt-6">
      <div className="animate-flip rounded-3xl border border-frost/60 bg-frost/70 px-6 py-10 text-center">
        <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          {it.lesson.level} · {it.kind} · {reverse ? "English → Deutsch" : "Deutsch → English"}
        </div>
        <div className="mt-4 font-display text-[32px] font-semibold leading-tight text-balance">{front}</div>
        {(!reverse || shown) && <button onClick={() => speak(it.de)} className="mt-3 text-[13px] text-primary">🔊 Listen</button>}
        {shown && <div className="mt-4 animate-rise text-[17px] text-primary">{back}</div>}
      </div>
      {!shown ? (
        <button className="btn-ink mt-5 w-full justify-center" onClick={() => setShown(true)}>Show answer</button>
      ) : (
        <div className="mt-5 grid grid-cols-4 gap-2">
          {([
            [1, "Again", "bg-destructive/10 text-destructive"],
            [2, "Hard", "bg-warn/15 text-foreground"],
            [3, "Good", "bg-sea/15 text-sea"],
            [4, "Easy", "bg-primary/15 text-primary"],
          ] as const).map(([g, l, cls]) => (
            <button key={g} onClick={() => onGrade(g)} className={`rounded-xl px-3 py-2.5 text-[13px] font-medium ${cls}`}>{l}</button>
          ))}
        </div>
      )}
    </div>
  );
}

type Mode = "mixed" | "cards" | "quiz" | "type" | "listen" | "match" | "test";
const MODES: { id: Mode; label: string; d: string }[] = [
  { id: "mixed", label: "Mixed", d: "A mix of everything except listening" },
  { id: "cards", label: "Flashcards", d: "Flip and rate yourself" },
  { id: "quiz", label: "Quiz", d: "Pick the right meaning" },
  { id: "type", label: "Type it", d: "Write the German word" },
  { id: "listen", label: "Listen", d: "Hear it, write it" },
  { id: "match", label: "Match", d: "Pair words and meanings" },
  { id: "test", label: "Test", d: "Every card in your deck, every answer typed by hand" },
];

function buildItems(mode: Mode, pool: Card[]): { ex: Exercise }[] {
  const ids = pool.map((c) => c.id);

  if (mode === "test") {
    // Full test: every card in the deck, no multiple choice or matching —
    // each question has to be typed out manually.
    return shuffle(
      ids
        .map((id) => spellQuestion(id))
        .filter(Boolean)
        .map((ex) => ({ ex: ex! })),
    );
  }

  if (mode === "quiz") {
    return ids
      .map((id) => meaningQuestion(id))
      .filter(Boolean)
      .map((ex) => ({ ex: ex! }));
  }

  if (mode === "type") {
    return ids
      .map((id) => spellQuestion(id))
      .filter(Boolean)
      .map((ex) => ({ ex: ex! }));
  }

  if (mode === "listen") {
    return ids
      .map((id) => spellQuestion(id))
      .filter(Boolean)
      .map((ex) => ({
        ex: {
          ...(ex as Extract<Exercise, { type: "spell" }>),
          audio: true,
        },
      }));
  }

  if (mode === "match") {
    return buildMatchItems(ids);
  }

  if (mode === "mixed") {
    const quiz = ids
      .map((id) => meaningQuestion(id))
      .filter(Boolean)
      .map((ex) => ({ ex: ex! }));

    const type = ids
      .map((id) => spellQuestion(id))
      .filter(Boolean)
      .map((ex) => ({ ex: ex! }));

    const match = buildMatchItems(ids);

    return shuffle([...quiz, ...type, ...match]);
  }

  return [];
}

function buildMatchItems(ids: string[]): { ex: Exercise }[] {
  const items = shuffle(ids.map((id) => cardItem(id)!).filter(Boolean));
  const out: { ex: Exercise }[] = [];

  for (let i = 0; i < items.length; i += 5) {
    const chunk = items.slice(i, i + 5);

    if (chunk.length >= 2) {
      out.push({
        ex: {
          type: "match",
          pairs: chunk.map((it) => [it.de, it.en] as [string, string]),
        },
      });
    }
  }

  return out;
}

function ModeSession({ mode, pool, isDue, hasCards, session, result, onStart, onFinish }: {
  mode: Mode; pool: Card[]; isDue: boolean; hasCards: boolean;
  session: { items: { ex: Exercise }[]; key: number } | null; result: string | null;
  onStart: (items: { ex: Exercise }[]) => void; onFinish: (r: string) => void;
}) {
  if (session) return <Runner key={session.key} items={session.items} onFinish={(c, t) => onFinish(`${c}/${t}`)} />;
  const m = MODES.find((x) => x.id === mode)!;
  const blurb = !hasCards
    ? "Complete a lesson to start your deck."
    : mode === "test"
      ? `${pool.length} card${pool.length === 1 ? "" : "s"} — every answer typed by hand.`
      : isDue
        ? `${pool.length} due cards.`
        : `Nothing due — practising your ${pool.length} weakest cards.`;
  return (
    <div className="py-8 text-center">
      {result && (
        <>
          <div className="eyebrow text-sea">Fertig</div>
          <div className="mt-2 font-display text-[52px] font-semibold leading-none">{result}</div>
        </>
      )}
      <p className="mt-4 font-display text-[22px]">{m.label}</p>
      <p className="mt-1 text-[13px] text-muted-foreground">
        {m.d}. {blurb}
      </p>
      {hasCards && <button className="btn-ink mt-6" onClick={() => onStart(buildItems(mode, pool))}>{result ? "Again" : "Start"} →</button>}
    </div>
  );
}