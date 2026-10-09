import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Panel } from "@/components/AppShell";
import { LevelPicker } from "@/components/LevelPicker";
import { CLOZE_EXTRA, lessonsByLevel, shuffle, type Exercise, type Level } from "@/lib/content";
import { recordGame } from "@/lib/store";

export const Route = createFileRoute("/games/cloze")({
  head: () => ({
    meta: [
      { title: "Lückentext Blitz · Sprachweg" },
      { name: "description", content: "A 60-second German fill-in-the-blank challenge for A1, A2 and B1." },
      { property: "og:title", content: "Lückentext Blitz" },
      { property: "og:description", content: "Fill as many German gaps as you can in 60 seconds." },
    ],
  }),
  component: Cloze,
});

type Fill = Extract<Exercise, { type: "fill" }>;

function buildPool(level: Level): Fill[] {
  const ls = lessonsByLevel(level);
  const fills = ls.flatMap((l) => l.extra.filter((e): e is Fill => e.type === "fill")).concat((CLOZE_EXTRA[level] ?? []).map((f) => ({ type: "fill", ...f }) as Fill));
  // Gap a vocabulary word inside each phrase that contains one.
  const vocab = ls.flatMap((l) => l.vocab.map((v) => v.de.replace(/^(der|die|das) /, "")));
  const fromPhrases = ls.flatMap((l) =>
    l.phrases.flatMap((p) => {
      const words = p.de.split(" ");
      const idx = words.findIndex((w) => w.replace(/[.,!?]/g, "").length > 3);
      if (idx < 0) return [];
      const ans = words[idx]!.replace(/[.,!?]/g, "");
      const tail = words[idx]!.slice(ans.length);
      const opts = shuffle(vocab.filter((v) => v !== ans)).slice(0, 2);
      return [{ type: "fill", before: words.slice(0, idx).join(" "), after: tail + " " + words.slice(idx + 1).join(" "), options: [ans, ...opts], answer: ans, en: p.en } as Fill];
    }),
  );
  return shuffle([...fills, ...fromPhrases]);
}

function Cloze() {
  const [level, setLevel] = useState<Level>("A1");
  const [state, setState] = useState<"idle" | "play" | "over">("idle");
  const [pool, setPool] = useState<Fill[]>([]);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [time, setTime] = useState(60);
  const [flash, setFlash] = useState<"ok" | "bad" | null>(null);

  useEffect(() => {
    if (state !== "play") return;
    if (time <= 0) {
      setState("over");
      recordGame("cloze", score * 2);
      return;
    }
    const t = setTimeout(() => setTime((x) => x - 1), 1000);
    return () => clearTimeout(t);
  }, [state, time, score]);

  const start = () => {
    setPool(buildPool(level));
    setI(0);
    setScore(0);
    setTime(60);
    setState("play");
  };

  const q = pool.length ? pool[i % pool.length] : null;
  const opts = useMemo(() => (q ? shuffle(q.options) : []), [q, i]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (o: string) => {
    if (!q) return;
    const ok = o === q.answer;
    setFlash(ok ? "ok" : "bad");
    setTimeout(() => setFlash(null), 250);
    if (ok) setScore((s) => s + 1);
    else setTime((t) => Math.max(0, t - 3));
    setI((x) => x + 1);
  };

  return (
    <div className="grid grid-cols-12 gap-5">
      <Panel className="col-span-12 lg:col-span-4">
        <div className="eyebrow">Lückentext Blitz</div>
        <h1 className="mt-2 font-display text-[30px] font-semibold">60 Sekunden</h1>
        <p className="mt-2 text-[13px] text-muted-foreground">Pick the missing word. A wrong answer costs 3 seconds.</p>
        <div className="mt-5"><LevelPicker value={level} onChange={(l) => { setLevel(l); setState("idle"); }} /></div>
      </Panel>
      <Panel className="col-span-12 p-8 lg:col-span-8" delay={80}>
        {state === "play" && q ? (
          <div className={flash === "bad" ? "animate-shake" : ""}>
            <div className="flex items-center justify-between font-mono text-[12px]">
              <span className="text-primary">Score {score}</span>
              <span className={time <= 10 ? "text-destructive" : "text-muted-foreground"}>{time}s</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-sea transition-all duration-1000 ease-linear" style={{ width: `${(time / 60) * 100}%` }} />
            </div>
            <p className={`mt-8 font-display text-[24px] italic leading-snug transition-colors ${flash === "ok" ? "text-sea" : ""}`}>
              {q.before} <span className="border-b border-dashed border-primary/50 px-1 text-primary">{"\u00a0".repeat(8)}</span> {q.after}
            </p>
            {q.en && <p className="mt-2 text-[13px] text-muted-foreground">{q.en}</p>}
            <div className="mt-6 flex flex-wrap gap-2">
              {opts.map((o) => (
                <button key={o} onClick={() => pick(o)} className="chip px-5 py-2.5 text-[14px]">{o}</button>
              ))}
            </div>
          </div>
        ) : (
          <div className="py-10 text-center">
            {state === "over" && (
              <>
                <div className="eyebrow text-sea">Zeit ist um</div>
                <div className="mt-3 font-display text-[64px] font-semibold leading-none">{score}</div>
                <p className="mt-2 text-[13px] text-muted-foreground">gaps filled</p>
              </>
            )}
            <button className="btn-ink mt-7" onClick={start}>{state === "over" ? "Play again" : "Start"} →</button>
          </div>
        )}
      </Panel>
    </div>
  );
}
