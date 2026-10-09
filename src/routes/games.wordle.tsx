import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { Panel } from "@/components/AppShell";
import { specialFromKey, UmlautBar } from "@/components/UmlautBar";
import { LevelPicker } from "@/components/LevelPicker";
import { WORDLE_WORDS, type Item, type Level } from "@/lib/content";
import { recordGame } from "@/lib/store";

export const Route = createFileRoute("/games/wordle")({
  head: () => ({
    meta: [
      { title: "Wortle — German word guess · Sprachweg" },
      { name: "description", content: "Guess the five-letter German word from your level in six tries." },
      { property: "og:title", content: "Wortle — German word guess" },
      { property: "og:description", content: "A German Wordle with A1, A2 and B1 vocabulary." },
    ],
  }),
  component: Wordle,
});

const ROWS = ["QWERTZUIOPÜ", "ASDFGHJKLÖÄ", "YXCVBNM"];
type Mark = "hit" | "near" | "miss";

function score(guess: string, target: string): Mark[] {
  const res: Mark[] = Array(5).fill("miss");
  const left = target.split("");
  guess.split("").forEach((c, i) => {
    if (c === target[i]) {
      res[i] = "hit";
      left[i] = "";
    }
  });
  guess.split("").forEach((c, i) => {
    if (res[i] === "hit") return;
    const j = left.indexOf(c);
    if (j >= 0) {
      res[i] = "near";
      left[j] = "";
    }
  });
  return res;
}

const tone: Record<Mark, string> = { hit: "bg-sea text-accent-foreground", near: "bg-warn text-foreground", miss: "bg-foreground/25 text-primary-foreground" };

function Wordle() {
  const [level, setLevel] = useState<Level>("A1");
  const [target, setTarget] = useState<Item | null>(null);
  const [guesses, setGuesses] = useState<string[]>([]);
  const [cur, setCur] = useState("");
  const [shake, setShake] = useState(false);

  const newGame = useCallback((lv: Level) => {
    const list = WORDLE_WORDS[lv];
    setTarget(list[Math.floor(Math.random() * list.length)] ?? null);
    setGuesses([]);
    setCur("");
  }, []);
  useEffect(() => newGame(level), [level, newGame]);

  const won = target && guesses.includes(target.de);
  const over = won || guesses.length >= 6;

  const press = useCallback(
    (k: string) => {
      if (!target || over) return;
      if (k === "ENTER") {
        if (cur.length !== 5) {
          setShake(true);
          setTimeout(() => setShake(false), 300);
          return;
        }
        const ng = [...guesses, cur];
        setGuesses(ng);
        setCur("");
        if (cur === target.de || ng.length >= 6) recordGame("wordle", cur === target.de ? 15 : 3);
      } else if (k === "BACK") setCur((c) => c.slice(0, -1));
      else if (cur.length < 5) setCur((c) => c + k);
    },
    [cur, guesses, over, target],
  );

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey) return;
      const sp = specialFromKey(e, true);
      if (sp) press(sp);
      else if (e.key === "Enter") press("ENTER");
      else if (e.key === "Backspace") press("BACK");
      else if (/^[a-zäöüß]$/i.test(e.key)) press(e.key.toUpperCase());
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [press]);

  const keyMarks: Record<string, Mark> = {};
  if (target)
    guesses.forEach((g) =>
      score(g, target.de).forEach((m, i) => {
        const ch = g[i]!;
        const prev = keyMarks[ch];
        if (prev === "hit" || (prev === "near" && m === "miss")) return;
        keyMarks[ch] = m;
      }),
    );

  return (
    <div className="grid grid-cols-12 gap-5">
      <Panel className="col-span-12 lg:col-span-4">
        <div className="eyebrow">Wortle</div>
        <h1 className="mt-2 font-display text-[30px] font-semibold">Rate das Wort</h1>
        <p className="mt-2 text-[13px] text-muted-foreground">Five letters, six tries. Green = right spot, amber = in the word.</p>
        <div className="mt-5"><LevelPicker value={level} onChange={setLevel} /></div>
        {over && target && (
          <div className="mt-6 animate-rise rounded-2xl bg-sky/20 p-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground">{won ? "Gewonnen!" : "The word was"}</div>
            <div className="mt-1 font-display text-[26px] font-semibold">{target.de}</div>
            <div className="text-[13px] text-muted-foreground">{target.en}</div>
            <button className="btn-ink mt-4" onClick={() => newGame(level)}>New word</button>
          </div>
        )}
      </Panel>
      <Panel className="col-span-12 flex flex-col items-center lg:col-span-8" delay={80}>
        <div className="grid gap-1.5">
          {Array.from({ length: 6 }, (_, r) => {
            const g = guesses[r];
            const word = g ?? (r === guesses.length ? cur : "");
            const marks = g && target ? score(g, target.de) : null;
            return (
              <div key={r} className={`grid grid-cols-5 gap-1.5 ${shake && r === guesses.length ? "animate-shake" : ""}`}>
                {Array.from({ length: 5 }, (_, c) => (
                  <span
                    key={c}
                    className={`grid size-12 place-items-center rounded-[10px] font-mono text-[18px] font-medium sm:size-14 ${marks ? `${tone[marks[c]!]} animate-flip` : word[c] ? "bg-sky/30 ring-1 ring-primary/30" : "bg-muted"}`}
                    style={marks ? { animationDelay: `${c * 90}ms` } : undefined}
                  >
                    {word[c] ?? ""}
                  </span>
                ))}
              </div>
            );
          })}
        </div>
        <div className="mt-6"><UmlautBar upper onInsert={press} /></div>
        <div className="mt-3 space-y-1.5">
          {ROWS.map((row, i) => (
            <div key={row} className="flex justify-center gap-1">
              {i === 2 && <button onClick={() => press("ENTER")} className="rounded-lg bg-primary px-3 font-mono text-[11px] text-primary-foreground">ENTER</button>}
              {row.split("").map((k) => (
                <button key={k} onClick={() => press(k)} className={`h-11 w-8 rounded-lg font-mono text-[13px] font-medium sm:w-9 ${keyMarks[k] ? tone[keyMarks[k]] : "bg-muted hover:bg-primary/10"}`}>
                  {k}
                </button>
              ))}
              {i === 2 && <button onClick={() => press("BACK")} className="rounded-lg bg-muted px-3 font-mono text-[13px]">⌫</button>}
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
