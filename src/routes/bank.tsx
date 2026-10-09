import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Panel } from "@/components/AppShell";
import { Runner } from "@/components/Runner";
import type { Exercise } from "@/lib/content";
import { shuffle } from "@/lib/content";
import { speak } from "@/lib/speak";
import {
  addBank,
  addWord,
  ARTICLES,
  bankWords,
  deleteBank,
  deleteWord,
  displayWord,
  dueWords,
  fold,
  loadDictionary,
  renameBank,
  reviewWord,
  searchDictionary,
  useWordDB,
  weakestWords,
  WORD_LEVELS,
  WORD_POS,
  wordStrength,
  splitArticle,
  type DictEntry,
  type Grade,
  type Word,
  type WordLevel,
} from "@/lib/wordbank";

export const Route = createFileRoute("/bank")({
  head: () => ({
    meta: [
      { title: "Word bank · Sprachweg" },
      { name: "description", content: "Build your own German word banks and review them with spaced repetition." },
      { property: "og:title", content: "Word bank · Sprachweg" },
      { property: "og:description", content: "Save the words you meet and bring them back right before you forget them." },
    ],
  }),
  component: WordBank,
});

type Mode = "mixed" | "cards" | "quiz" | "type" | "match";
const MODES: { id: Mode; label: string; d: string }[] = [
  { id: "mixed", label: "Mixed", d: "A mix of quiz and typing" },
  { id: "cards", label: "Flashcards", d: "Flip and rate yourself" },
  { id: "quiz", label: "Quiz", d: "Pick the right meaning" },
  { id: "type", label: "Type it", d: "Read the meaning, write the German word" },
  { id: "match", label: "Match", d: "Pair words and meanings" },
];

const field = "w-full rounded-xl border border-border bg-background/70 px-3 py-2 text-[13px] outline-none focus:ring-1 focus:ring-primary/50";

function shortMeaning(d: string) {
  return d.split(/[;,(]/)[0]?.trim() || d;
}

function WordBank() {
  const db = useWordDB();
  const banks = useMemo(() => Object.values(db.banks).sort((a, b) => a.createdAt - b.createdAt), [db.banks]);
  const [bankId, setBankId] = useState<string | null>(null);
  const bank = (bankId && db.banks[bankId]) || banks[0];

  const [mode, setMode] = useState<Mode>("cards");
  const [extraIds, setExtraIds] = useState<string[] | null>(null);
  const [session, setSession] = useState<{ items: { ex: Exercise }[]; key: number } | null>(null);
  const [result, setResult] = useState<string | null>(null);

  const words = bank ? bankWords(db, bank.id) : [];
  const due = bank ? dueWords(db, bank.id) : [];
  const weakest = bank ? weakestWords(db, bank.id, 10) : [];
  const queue = extraIds ? extraIds.map((id) => db.words[id]).filter(Boolean) : due;

  const switchBank = (id: string) => {
    setBankId(id);
    setExtraIds(null);
    setSession(null);
    setResult(null);
  };

  const grade = (w: Word, g: Grade) => {
    reviewWord(w.id, g);
    if (extraIds) setExtraIds(extraIds.filter((id) => id !== w.id));
  };

  const startMatch = () => {
    const pool = shuffle(due.length ? due.slice(0, 10) : weakest);
    const items: { ex: Exercise }[] = [];
    for (let i = 0; i < pool.length; i += 5) {
      const chunk = pool.slice(i, i + 5);
      if (chunk.length >= 2) {
        items.push({ ex: { type: "match", pairs: chunk.map((w) => [displayWord(w), shortMeaning(w.definition)] as [string, string]) } });
      }
    }
    setResult(null);
    setSession({ items, key: Date.now() });
  };
  return (
    <div className="grid grid-cols-12 gap-5">
      {/* Banks */}
      <Panel className="col-span-12 p-5">
        <BankBar banks={banks} activeId={bank?.id} counts={(id) => bankWords(db, id).length} onPick={switchBank} />
      </Panel>

      {/* Review */}
      <Panel className="col-span-12 p-8 md:col-span-7" delay={40}>
        <div className="mb-6 flex flex-wrap gap-1.5">
          {MODES.map((m) => (
            <button
              key={m.id}
              title={m.d}
              onClick={() => { setMode(m.id); setSession(null); setResult(null); }}
              className={`chip px-3 py-1.5 text-[12px] ${mode === m.id ? "bg-primary/15 text-primary ring-1 ring-primary/40" : ""}`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {mode === "match" ? (
          session ? (
            <Runner key={session.key} items={session.items} onFinish={(c, t) => { setSession(null); setResult(`${c}/${t}`); }} />
          ) : (
            <div className="py-8 text-center">
              {result && (<><div className="eyebrow text-sea">Fertig</div><div className="mt-2 font-display text-[52px] font-semibold leading-none">{result}</div></>)}
              <p className="mt-4 font-display text-[22px]">Match</p>
              <p className="mt-1 text-[13px] text-muted-foreground">
                {words.length < 2 ? "Add at least two words to play." : due.length ? `${Math.min(due.length, 10)} due words.` : `Nothing due — practising your ${weakest.length} weakest words.`}
              </p>
              {words.length >= 2 && <button className="btn-ink mt-6" onClick={startMatch}>{result ? "Again" : "Start"} →</button>}
            </div>
          )
        ) : (
          <>
            <div className="flex items-baseline justify-between">
              <div className="eyebrow text-sea">{extraIds ? "Extra practice" : "Due now"}</div>
              <div className="font-display text-[34px] font-semibold leading-none">{queue.length}</div>
            </div>
            {queue[0] ? (() => {
            const w = queue[0];
            const key = w.id + w.reps + queue.length;
            let kind: "cards" | "quiz" | "type" =
                mode === "mixed" ? ((w.reps + w.id.charCodeAt(0)) % 2 === 0 ? "quiz" : "type") : (mode as "cards" | "quiz" | "type");
            if (kind === "quiz" && words.length < 2) kind = "type"; // quiz needs distractors
            const g = (x: Grade) => grade(w, x);
            return kind === "cards" ? <Flashcard key={key} word={w} onGrade={g} />
                : kind === "quiz" ? <QuizCard key={key} word={w} pool={words} onGrade={g} />
                : <TypeCard key={key} word={w} onGrade={g} />;
            })() : (
              <div className="py-10 text-center">
                <p className="font-display text-[24px]">{words.length ? "Alles erledigt!" : "Leere Bank"}</p>
                <p className="mt-2 text-[13px] text-muted-foreground">
                  {words.length ? "No words are due right now." : "Add your first word on the right to start reviewing."}
                </p>
                {words.length > 0 && (
                  <div className="mt-6 flex justify-center">
                    <button className="btn-ink" onClick={() => setExtraIds(weakest.map((w) => w.id))}>Practise weakest {weakest.length}</button>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </Panel>

      {/* Add + list */}
      <Panel className="col-span-12 md:col-span-5" delay={80}>
        {bank && <AddWord bankId={bank.id} />}
        <div className="eyebrow mt-8">{bank?.name ?? "Words"} · {words.length}</div>
        <div className="mt-3 max-h-[301px] space-y-1.5 overflow-y-auto pr-1">
          {words.map((w) => (
            <div key={w.id} className="group flex items-center justify-between rounded-xl bg-sky/15 px-3 py-2">
              <div className="min-w-0">
                <div className="truncate text-[13px] font-medium">{displayWord(w)} <span className="font-mono text-[10px] text-muted-foreground">{w.level}</span></div>
                <div className="truncate text-[11px] text-muted-foreground">{w.definition}</div>
              </div>
              <div className="ml-3 flex shrink-0 items-center gap-2">
                <div className="flex gap-0.5" title="Memory strength">
                  {[1, 2, 3, 4].map((n) => (
                    <span key={n} className={`h-3 w-1.5 rounded-full ${wordStrength(w) >= n ? "bg-sea" : "bg-muted"}`} />
                  ))}
                </div>
                <button onClick={() => deleteWord(w.id)} aria-label={`Remove ${w.lemma}`} className="text-[15px] leading-none text-muted-foreground opacity-0 transition hover:text-destructive group-hover:opacity-100 focus:opacity-100">×</button>
              </div>
            </div>
          ))}
          {!words.length && <p className="text-[13px] text-muted-foreground">Empty for now.</p>}
        </div>
      </Panel>
    </div>
  );
}

/* ───────────── Banks ───────────── */

function BankBar({ banks, activeId, counts, onPick }: {
  banks: { id: string; name: string }[]; activeId?: string; counts: (id: string) => number; onPick: (id: string) => void;
}) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState(false);
  const active = banks.find((b) => b.id === activeId);

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <div className="eyebrow mr-2">Banks</div>
      {banks.map((b) => (
        <button key={b.id} onClick={() => onPick(b.id)} className={`chip px-3 py-1.5 text-[12px] ${b.id === activeId ? "bg-primary/15 text-primary ring-1 ring-primary/40" : ""}`}>
          {b.name} <span className="ml-1 opacity-60">{counts(b.id)}</span>
        </button>
      ))}
      {creating ? (
        <form
          className="flex gap-1.5"
          onSubmit={(e) => { e.preventDefault(); if (name.trim()) { onPick(addBank(name)); setName(""); setCreating(false); } }}
        >
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Bank name" className={`${field} w-40 py-1.5`} />
          <button className="btn-ink px-3 py-1.5 text-[12px]" type="submit">Create</button>
          <button className="btn-ghost px-3 py-1.5 text-[12px]" type="button" onClick={() => setCreating(false)}>Cancel</button>
        </form>
      ) : (
        <button onClick={() => setCreating(true)} className="chip px-3 py-1.5 text-[12px]">+ New bank</button>
      )}
      {active && !creating && (
        <div className="ml-auto flex items-center gap-1.5">
          {renaming ? (
            <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); const v = new FormData(e.currentTarget).get("n") as string; renameBank(active.id, v); setRenaming(false); }}>
              <input name="n" autoFocus defaultValue={active.name} className={`${field} w-40 py-1.5`} />
              <button className="btn-ink px-3 py-1.5 text-[12px]" type="submit">Save</button>
            </form>
          ) : (
            <button className="text-[12px] text-muted-foreground hover:text-foreground" onClick={() => setRenaming(true)}>Rename</button>
          )}
          {banks.length > 1 && (
            <button
              className="text-[12px] text-muted-foreground hover:text-destructive"
              onClick={() => {
                if (confirm(`Delete “${active.name}” and all ${counts(active.id)} words in it?`)) {
                  const next = banks.find((b) => b.id !== active.id)!;
                  onPick(next.id);
                  deleteBank(active.id);
                }
              }}
            >
              Delete
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* ───────────── Add word (with dictionary suggestions) ───────────── */

function AddWord({ bankId }: { bankId: string }) {
  const [dict, setDict] = useState<DictEntry[]>([]);
  const [lemma, setLemma] = useState("");
  const [article, setArticle] = useState("");
  const [plural, setPlural] = useState("");
  const [pos, setPos] = useState<string>("Noun");
  const [level, setLevel] = useState<WordLevel>("A1");
  const [ipa, setIpa] = useState("");
  const [definition, setDefinition] = useState("");
  const [example, setExample] = useState("");
  const [exampleEn, setExampleEn] = useState("");
  const [srcId, setSrcId] = useState<string | null>(null);
  const [focus, setFocus] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => { loadDictionary().then(setDict); }, []);

  const suggestions = useMemo(() => (srcId ? [] : searchDictionary(dict, lemma)), [dict, lemma, srcId]);

  const pick = (e: DictEntry) => {
    const p = splitArticle(e.lemma);
    setLemma(p.lemma);
    setArticle(e.article ?? p.article);
    if (p.article) setPos("Noun");
    setPlural(e.plural ?? "");
    setPos(e.pos);
    setLevel(e.cefr_level);
    setIpa(e.ipa);
    setDefinition(e.definition_target);
    setExample(e.example_de ?? "");
    setExampleEn(e.example_en ?? "");
    setSrcId(e.id);
    setMsg(null);
  };

  const reset = () => {
    setLemma(""); setArticle(""); setPlural(""); setIpa(""); setDefinition(""); setExample(""); setExampleEn(""); setSrcId(null);
  };

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const r = addWord({ bankId, lemma, article, plural, pos, level, ipa, definition, example, exampleEn, srcId });
    if (r.ok) { setMsg({ ok: true, text: `Added “${lemma.trim()}”.` }); reset(); }
    else setMsg({ ok: false, text: r.error });
  };

  return (
    <form onSubmit={submit}>
      <div className="eyebrow">Add a word</div>

      <div className="relative mt-3">
        <input
          value={lemma}
          onChange={(e) => {
  const p = splitArticle(e.target.value);
  if (p.article) { setArticle(p.article); setPos("Noun"); setLemma(p.lemma); }
  else setLemma(e.target.value);
  setSrcId(null); setMsg(null);
}}
          onFocus={() => setFocus(true)}
          onBlur={() => setTimeout(() => setFocus(false), 120)}
          placeholder={dict.length ? `Type German or English — ${dict.length} words suggested` : "Type a German word"}
          className={field}
          autoComplete="off"
          lang="de"
        />
        {focus && suggestions.length > 0 && (
          <div className="absolute z-10 mt-1 w-full overflow-hidden rounded-xl border border-border bg-background shadow-lg">
            {suggestions.map((s) => (
              <button type="button" key={s.id} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(s)} className="block w-full px-3 py-2 text-left hover:bg-primary/10">
                <div className="flex items-baseline gap-2">
                  <span className="text-[13px] font-medium">{(() => { const p = splitArticle(s.lemma); const a = s.article ?? p.article; return `${a ? a + " " : ""}${p.lemma}`; })()}</span>
                  <span className="font-mono text-[10px] text-muted-foreground">{s.cefr_level} · {s.pos}</span>
                </div>
                <div className="truncate text-[11px] text-muted-foreground">{s.definition_target}</div>
              </button>
            ))}
          </div>
        )}
      </div>

      {srcId && <p className="mt-1.5 text-[11px] text-sea">Filled in from the dictionary — edit anything you like.</p>}

      <div className="mt-2 grid grid-cols-3 gap-2">
        <select value={pos} onChange={(e) => setPos(e.target.value)} className={field}>{WORD_POS.map((p) => <option key={p}>{p}</option>)}</select>
        <select value={level} onChange={(e) => setLevel(e.target.value as WordLevel)} className={field}>{WORD_LEVELS.map((l) => <option key={l}>{l}</option>)}</select>
        <input value={ipa} onChange={(e) => setIpa(e.target.value)} placeholder="/IPA/" className={`${field} font-mono`} />
      </div>

      {pos === "Noun" && (
        <div className="mt-2 grid grid-cols-2 gap-2">
          <select value={article} onChange={(e) => setArticle(e.target.value)} className={field}>
            <option value="">Article…</option>
            {ARTICLES.map((a) => <option key={a}>{a}</option>)}
          </select>
          <input value={plural} onChange={(e) => setPlural(e.target.value)} placeholder="Plural" className={field} />
        </div>
      )}

      <textarea value={definition} onChange={(e) => setDefinition(e.target.value)} placeholder="Meaning in English" rows={2} className={`${field} mt-2 resize-none`} />
      <input value={example} onChange={(e) => setExample(e.target.value)} placeholder="Example sentence (optional)" className={`${field} mt-2`} />
      {example && <input value={exampleEn} onChange={(e) => setExampleEn(e.target.value)} placeholder="Translation of the example" className={`${field} mt-2`} />}

      <div className="mt-3 flex items-center gap-3">
        <button type="submit" className="btn-ink">Add to bank</button>
        {msg && <span className={`text-[12px] ${msg.ok ? "text-sea" : "text-destructive"}`}>{msg.text}</span>}
      </div>
    </form>
  );
}

/* ───────────── Review cards ───────────── */

const GRADES = [
  [1, "Again", "bg-destructive/10 text-destructive"],
  [2, "Hard", "bg-warn/15 text-foreground"],
  [3, "Good", "bg-sea/15 text-sea"],
  [4, "Easy", "bg-primary/15 text-primary"],
] as const;

function QuizCard({ word, pool, onGrade }: { word: Word; pool: Word[]; onGrade: (g: Grade) => void }) {
  const reverse = useMemo(() => Math.random() < 0.5, []); // false: word → meaning, true: meaning → word
  const options = useMemo(
    () => shuffle([word, ...shuffle(pool.filter((w) => w.id !== word.id)).slice(0, 3)]),
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const [picked, setPicked] = useState<string | null>(null);
  const label = (w: Word) => (reverse ? displayWord(w) : shortMeaning(w.definition));
  const correct = picked === word.id;

  return (
    <div className="mt-6">
      <div className="rounded-3xl border border-frost/60 bg-frost/70 px-6 py-10 text-center">
        <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          {word.level} · {word.pos} · {reverse ? "Pick the German word" : "Pick the meaning"}
        </div>
        <div className="mt-4 font-display text-[32px] font-semibold leading-tight text-balance">
          {reverse ? shortMeaning(word.definition) : displayWord(word)}
        </div>
        {!reverse && (
          <div className="mt-2 flex items-center justify-center gap-3">
            {word.ipa && <span className="font-mono text-[12px] text-muted-foreground">{word.ipa}</span>}
            <button onClick={() => speak(word.lemma)} className="text-[13px] text-primary">🔊 Listen</button>
          </div>
        )}
      </div>

      <div className="mt-5 grid gap-2">
        {options.map((o) => {
          const state = picked === null ? "" : o.id === word.id ? "bg-sea/15 text-sea ring-1 ring-sea/40" : o.id === picked ? "bg-destructive/10 text-destructive" : "opacity-50";
          return (
            <button key={o.id} disabled={picked !== null} onClick={() => setPicked(o.id)} className={`rounded-xl bg-sky/15 px-4 py-3 text-left text-[14px] ${state}`}>
              {label(o)}
            </button>
          );
        })}
      </div>

      {picked !== null && (
        <div className="mt-4 animate-rise text-center">
          <div className={`font-display text-[20px] ${correct ? "text-sea" : "text-destructive"}`}>{correct ? "Richtig!" : "Nicht ganz"}</div>
          {!correct && <div className="mt-1 text-[13px] text-muted-foreground">{displayWord(word)} = {word.definition}</div>}
          <button className="btn-ink mt-4 w-full justify-center" onClick={() => onGrade(correct ? 3 : 1)}>Continue →</button>
        </div>
      )}
    </div>
  );
}

function Flashcard({ word, onGrade }: { word: Word; onGrade: (g: Grade) => void }) {
  const reverse = useMemo(() => word.reps > 1 && Math.random() < 0.5, [word.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [shown, setShown] = useState(false);
  const front = reverse ? shortMeaning(word.definition) : displayWord(word);

  return (
    <div className="mt-6">
      <div className="animate-flip rounded-3xl border border-frost/60 bg-frost/70 px-6 py-10 text-center">
        <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          {word.level} · {word.pos} · {reverse ? "English → Deutsch" : "Deutsch → English"}
        </div>
        <div className="mt-4 font-display text-[32px] font-semibold leading-tight text-balance">{front}</div>
        {(!reverse || shown) && (
          <div className="mt-2 flex items-center justify-center gap-3">
            {word.ipa && <span className="font-mono text-[12px] text-muted-foreground">{word.ipa}</span>}
            <button onClick={() => speak(word.lemma)} className="text-[13px] text-primary">🔊 Listen</button>
          </div>
        )}
        {shown && (
          <div className="mt-4 animate-rise">
            <div className="text-[17px] text-primary">{reverse ? displayWord(word) : word.definition}</div>
            {word.plural && <div className="mt-1 text-[12px] text-muted-foreground">Plural: {word.plural}</div>}
            {word.example && (
              <div className="mt-3 text-[13px]">
                <div>{word.example}</div>
                {word.exampleEn && <div className="text-muted-foreground">{word.exampleEn}</div>}
              </div>
            )}
          </div>
        )}
      </div>
      {!shown ? (
        <button className="btn-ink mt-5 w-full justify-center" onClick={() => setShown(true)}>Show answer</button>
      ) : (
        <div className="mt-5 grid grid-cols-4 gap-2">
          {GRADES.map(([g, l, cls]) => (
            <button key={g} onClick={() => onGrade(g)} className={`rounded-xl px-3 py-2.5 text-[13px] font-medium ${cls}`}>{l}</button>
          ))}
        </div>
      )}
    </div>
  );
}

function TypeCard({ word, onGrade }: { word: Word; onGrade: (g: Grade) => void }) {
  const [value, setValue] = useState("");
  const [checked, setChecked] = useState<null | { correct: boolean; exact: boolean }>(null);

  const check = (e: React.FormEvent) => {
    e.preventDefault();
    if (checked) return;
    const typed = value.trim();
    const target = displayWord(word);
    const correct = fold(typed) === fold(word.lemma);
    const exact = typed.toLowerCase() === word.lemma.toLowerCase() || typed.toLowerCase() === target.toLowerCase();
    setChecked({ correct, exact });
  };

  return (
    <form onSubmit={check} className="mt-6">
      <div className="rounded-3xl border border-frost/60 bg-frost/70 px-6 py-10 text-center">
        <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{word.level} · {word.pos} · Write the German word</div>
        <div className="mt-4 font-display text-[24px] font-semibold leading-snug text-balance">{word.definition}</div>
        {word.pos === "Noun" && word.article && !word.article.includes("/") && <div className="mt-2 text-[12px] text-muted-foreground">Noun · {word.article === "der" ? "masculine" : word.article === "die" ? "feminine" : "neuter"}</div>}
      </div>

      <input
        autoFocus
        lang="de"
        value={value}
        disabled={!!checked}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Type it…"
        className={`${field} mt-5 py-3 text-center text-[16px]`}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
      />

      {!checked ? (
        <div className="mt-4 flex gap-2">
          <button type="submit" className="btn-ink flex-1 justify-center">Check</button>
          <button type="button" className="btn-ghost" onClick={() => setChecked({ correct: false, exact: false })}>Show</button>
        </div>
      ) : (
        <div className="mt-4 animate-rise text-center">
          <div className={`font-display text-[22px] ${checked.correct ? "text-sea" : "text-destructive"}`}>
            {checked.correct ? (checked.exact ? "Richtig!" : "Almost — watch the spelling") : "Nicht ganz"}
          </div>
          <div className="mt-1 text-[16px] text-primary">{displayWord(word)}</div>
          {word.ipa && <div className="font-mono text-[12px] text-muted-foreground">{word.ipa}</div>}
          <button type="button" onClick={() => speak(word.lemma)} className="mt-1 text-[13px] text-primary">🔊 Listen</button>
          <div className="mt-4 grid grid-cols-4 gap-2">
            {GRADES.map(([g, l, cls]) => (
              <button key={g} type="button" onClick={() => onGrade(g)} className={`rounded-xl px-3 py-2.5 text-[13px] font-medium ${cls}`}>{l}</button>
            ))}
          </div>
        </div>
      )}
    </form>
  );
}