import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Panel } from "@/components/AppShell";
import { LevelPicker } from "@/components/LevelPicker";
import { specialFromKey, UmlautBar } from "@/components/UmlautBar";
import { bareWord, CROSSWORD_EXTRA, lessonsByLevel, shuffle, WORDLE_WORDS, type Level } from "@/lib/content";
import { buildCrossword, type Placed } from "@/lib/crossword";
import { recordGame } from "@/lib/store";

export const Route = createFileRoute("/games/crossword")({
  head: () => ({
    meta: [
      { title: "Kreuzworträtsel — German crossword · Sprachweg" },
      { name: "description", content: "A German crossword generated from A1, A2 or B1 lesson vocabulary." },
      { property: "og:title", content: "Kreuzworträtsel — German crossword" },
      { property: "og:description", content: "Solve crosswords made from the German words you're learning." },
    ],
  }),
  component: Crossword,
});

type Puzzle = ReturnType<typeof buildCrossword>;

function makePuzzle(level: Level, count: number): Puzzle {
  const words = [
    ...lessonsByLevel(level).flatMap((l) =>
      l.vocab.map((v) => ({
        word: bareWord(v.de).toUpperCase(),
        clue: v.en.replace(/^the /, ""),
      })),
    ),
    ...WORDLE_WORDS[level].map((w) => ({
      word: w.de,
      clue: w.en,
    })),
    ...(CROSSWORD_EXTRA[level] ?? []).map((w) => ({
      word: w.word.toUpperCase(),
      clue: w.clue,
    })),
  ].filter((w) => /^[A-ZÄÖÜß]{3,10}$/.test(w.word));

  let best: Puzzle | null = null;

  for (let t = 0; t < 50; t++) {
    const p = buildCrossword(shuffle(words), count);

    // Only accept puzzles that fit inside 15 × 15.
    if (p.rows <= 15 && p.cols <= 15) {
      if (!best || p.placed.length > best.placed.length) {
        best = p;
      }

      // Stop early if we successfully placed all requested words.
      if (p.placed.length >= count) break;
    }
  }

  // Fallback: generate a smaller puzzle if 15 × 15 wasn't possible.
  if (!best) {
    best = buildCrossword(shuffle(words), Math.min(count, 8));
  }

  return best;
}

function Crossword() {
  const [level, setLevel] = useState<Level>("A1");
  const [count, setCount] = useState(8);
  const [pz, setPz] = useState<Puzzle | null>(null);
  const [vals, setVals] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);
  const [active, setActive] = useState<{ r: number; c: number; dir: "across" | "down" } | null>(null);
  const refs = useRef<Record<string, HTMLInputElement | null>>({});
  const recorded = useRef(false);

  const newGame = useCallback((lv: Level, n: number) => {
    setPz(makePuzzle(lv, n));
    setVals({});
    setChecked(false);
    setActive(null);
    recorded.current = false;
  }, []);
  useEffect(() => newGame(level, count), [level, count, newGame]);

  const cells = useMemo(() => {
    const m = new Map<string, { ch: string; num?: number; words: Placed[] }>();
    pz?.placed.forEach((p) => {
      for (let i = 0; i < p.word.length; i++) {
        const r = p.row + (p.dir === "down" ? i : 0);
        const c = p.col + (p.dir === "across" ? i : 0);
        const key = `${r},${c}`;
        const cell = m.get(key) ?? { ch: p.word[i]!, words: [] as Placed[] };
        cell.words.push(p);
        if (i === 0) cell.num = p.num;
        m.set(key, cell);
      }
    });
    return m;
  }, [pz]);

  const solved = cells.size > 0 && [...cells].every(([k, c]) => vals[k] === c.ch);
  useEffect(() => {
    if (solved && !recorded.current) {
      recorded.current = true;
      recordGame("crossword", 25);
    }
  }, [solved]);

  const activeWord = active && cells.get(`${active.r},${active.c}`)?.words.find((w) => w.dir === active.dir);
  const inActive = (r: number, c: number) =>
    activeWord && (activeWord.dir === "across" ? r === activeWord.row && c >= activeWord.col && c < activeWord.col + activeWord.word.length : c === activeWord.col && r >= activeWord.row && r < activeWord.row + activeWord.word.length);

  const focus = (r: number, c: number, dir: "across" | "down") => {
    const cell = cells.get(`${r},${c}`);
    if (!cell) return;
    const d = cell.words.some((w) => w.dir === dir) ? dir : cell.words[0]!.dir;
    setActive({ r, c, dir: d });
    refs.current[`${r},${c}`]?.focus();
  };

  const type = (r: number, c: number, v: string) => {
    const last = v.slice(-1);
    const ch = last === "ß" ? "ß" : last.toUpperCase();
    setVals((s) => ({ ...s, [`${r},${c}`]: ch }));
    setChecked(false);
    if (ch && active) {
      const nr = active.dir === "down" ? r + 1 : r;
      const nc = active.dir === "across" ? c + 1 : c;
      if (cells.has(`${nr},${nc}`)) focus(nr, nc, active.dir);
    }
  };

  const clues = (dir: "across" | "down") => pz?.placed.filter((p) => p.dir === dir).sort((a, b) => a.num - b.num) ?? [];

  return (
  <div className="grid grid-cols-12 gap-5">
    <Panel className="col-span-12 lg:col-span-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="eyebrow">Kreuzworträtsel</div>
          <h1 className="mt-1 font-display text-[28px] font-semibold">
            {solved ? "Gelöst! 🎉" : "Crossword"}
          </h1>
          <p className="font-mono text-[10px] text-muted-foreground">
            {pz?.placed.length ?? 0} words placed
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
            Words
            <input
                type="range"
                min={4}
                max={12}
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                className="w-24 accent-[var(--primary)]"
              />
            <span className="w-5 text-foreground">{count}</span>
          </label>

          <LevelPicker value={level} onChange={setLevel} />
        </div>
      </div>

      {pz && (
        <div className="mt-5 w-full">
          <div
            className="mx-auto grid w-full max-w-[min(100%,37.5rem)] gap-0.5"
            style={{
              gridTemplateColumns: `repeat(${pz.cols}, minmax(0, 1fr))`,
              aspectRatio: `${pz.cols} / ${pz.rows}`,
            }}
          >
            {Array.from({ length: pz.rows * pz.cols }, (_, i) => {
              const r = Math.floor(i / pz.cols);
              const c = i % pz.cols;
              const key = `${r},${c}`;
              const cell = cells.get(key);

              if (!cell) {
                return <div key={key} className="min-w-0" />;
              }

              const wrong =
                checked &&
                vals[key] &&
                vals[key] !== cell.ch;

              return (
                <div
                  key={key}
                  className="relative aspect-square min-w-0"
                >
                  {cell.num && (
                    <span className="pointer-events-none absolute left-[10%] top-[4%] z-10 font-mono text-[clamp(5px,1.2vw,8px)] text-muted-foreground">
                      {cell.num}
                    </span>
                  )}

                  <input
                    ref={(el) => {
                      refs.current[key] = el;
                    }}
                    value={vals[key] ?? ""}
                    onChange={(e) => type(r, c, e.target.value)}
                    onFocus={() =>
                      !active ||
                      active.r !== r ||
                      active.c !== c
                        ? focus(r, c, active?.dir ?? "across")
                        : undefined
                    }
                    onClick={() =>
                      active?.r === r && active.c === c
                        ? setActive({
                            ...active,
                            dir:
                              active.dir === "across"
                                ? "down"
                                : "across",
                          })
                        : undefined
                    }
                    onKeyDown={(e) => {
                      const sp = specialFromKey(e, true);

                      if (sp) {
                        e.preventDefault();
                        type(r, c, sp);
                        return;
                      }

                      if (
                        e.key === "Backspace" &&
                        !vals[key] &&
                        active
                      ) {
                        const pr =
                          active.dir === "down" ? r - 1 : r;
                        const pc =
                          active.dir === "across" ? c - 1 : c;

                        if (cells.has(`${pr},${pc}`)) {
                          focus(pr, pc, active.dir);
                        }
                      }
                    }}
                    maxLength={2}
                    className={`size-full min-w-0 rounded-[5px] text-center font-mono text-[clamp(9px,3vw,16px)] font-medium uppercase outline-none transition-colors ${
                      solved
                        ? "bg-sea/25 text-sea"
                        : wrong
                          ? "bg-destructive/15 text-destructive"
                          : active?.r === r &&
                              active.c === c
                            ? "bg-primary/25 ring-1 ring-primary"
                            : inActive(r, c)
                              ? "bg-sky/40"
                              : "bg-frost/80 ring-1 ring-border"
                    }`}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="mt-5 flex justify-center">
        <UmlautBar
          upper
          onInsert={(ch) =>
            active && type(active.r, active.c, ch)
          }
        />
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          className="btn-ink"
          onClick={() => setChecked(true)}
        >
          Check
        </button>

        <button
          className="btn-ghost"
          onClick={() =>
            setVals(
              Object.fromEntries(
                [...cells].map(([k, c]) => [k, c.ch]),
              ),
            )
          }
        >
          Reveal
        </button>

        <button
          className="btn-ghost"
          onClick={() => newGame(level, count)}
        >
          New puzzle
        </button>
      </div>
    </Panel>

    <Panel
      className="col-span-12 lg:col-span-5"
      delay={80}
    >
      {(["across", "down"] as const).map((d) => (
        <div key={d} className="mb-5">
          <div className="eyebrow mb-2">
            {d === "across"
              ? "Waagerecht · Across"
              : "Senkrecht · Down"}
          </div>

          <div className="space-y-1">
            {clues(d).map((p) => (
              <button
                key={p.num + d}
                onClick={() =>
                  focus(p.row, p.col, d)
                }
                className={`flex w-full gap-3 rounded-lg px-3 py-1.5 text-left text-[13px] ${
                  activeWord === p
                    ? "bg-primary/10 text-primary"
                    : "hover:bg-muted"
                }`}
              >
                <span className="w-5 font-mono text-[11px] text-muted-foreground">
                  {p.num}
                </span>

                <span className="flex-1">
                  {p.clue}
                </span>

                <span className="font-mono text-[10px] text-muted-foreground">
                  {p.word.length}
                </span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </Panel>
  </div>
);
}
