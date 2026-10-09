import { useEffect, useMemo, useRef, useState } from "react";
import { shuffle, type Exercise } from "@/lib/content";
import { speak } from "@/lib/speak";
import { specialFromKey, UmlautBar } from "./UmlautBar";

const norm = (s: string) =>
  s.trim().toLowerCase().replace(/[.!?,]/g, "").replace(/\s+/g, " ");

const labels: Record<Exercise["type"], string> = {
  mc: "Multiple choice",
  fill: "Fill in the blank",
  spell: "Spelling",
  order: "Sentence order",
  match: "Vocab matching",
};

export function ExerciseCard({
  ex,
  onDone,
  tag,
}: {
  ex: Exercise;
  onDone: (correct: boolean) => void;
  tag?: string;
}) {
  const [result, setResult] = useState<null | boolean>(null);

  return (
    <div>
      <div className="flex items-center justify-between">
        <div className="eyebrow">{labels[ex.type]}</div>
        {tag && (
          <span className="font-mono text-[10px] text-muted-foreground">
            {tag}
          </span>
        )}
      </div>

      <Body ex={ex} locked={result !== null} onResult={setResult} />

      {result !== null && (
        <div
          className={`mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 ${
            result
              ? "bg-sea/10 text-sea"
              : "bg-destructive/10 text-destructive"
          }`}
        >
          <div className="text-[13px] font-medium">
            {result ? (
              "Richtig! Well done."
            ) : (
              <>
                Not quite. Answer: <b>{answerText(ex)}</b>
              </>
            )}
          </div>

          <button
            type="button"
            className="btn-ink"
            onClick={() => onDone(result)}
            autoFocus
          >
            Continue →
          </button>
        </div>
      )}
    </div>
  );
}

function answerText(ex: Exercise) {
  if (ex.type === "order") return ex.words.join(" ");
  if (ex.type === "match") return "see the pairs above";
  return ex.answer;
}

function Body({
  ex,
  locked,
  onResult,
}: {
  ex: Exercise;
  locked: boolean;
  onResult: (r: boolean) => void;
}) {
  switch (ex.type) {
    case "mc":
      return (
        <Choice
          prompt={
            <p className="mt-4 font-display text-[21px] leading-snug text-balance">
              {ex.prompt}
            </p>
          }
          options={ex.options}
          answer={ex.answer}
          locked={locked}
          onResult={onResult}
        />
      );

    case "fill":
      return <Fill ex={ex} locked={locked} onResult={onResult} />;

    case "spell":
      return <Spell ex={ex} locked={locked} onResult={onResult} />;

    case "order":
      return <Order ex={ex} locked={locked} onResult={onResult} />;

    case "match":
      return <Match ex={ex} locked={locked} onResult={onResult} />;
  }
}

function Choice({
  prompt,
  options,
  answer,
  locked,
  onResult,
  onPick,
}: {
  prompt: React.ReactNode;
  options: string[];
  answer: string;
  locked: boolean;
  onResult: (r: boolean) => void;
  onPick?: (o: string) => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);

  return (
    <>
      {prompt}

      <div className="mt-5 flex flex-wrap gap-2">
        {options.map((o) => {
          const state = !picked
            ? ""
            : o === answer
              ? "bg-sea/15 ring-1 ring-sea/50 text-sea"
              : o === picked
                ? "bg-destructive/10 ring-1 ring-destructive/40 text-destructive animate-shake"
                : "opacity-50";

          return (
            <button
              type="button"
              key={o}
              disabled={locked}
              onClick={() => {
                setPicked(o);
                onPick?.(o);
                onResult(o === answer);
              }}
              className={`chip ${state}`}
            >
              {o}
            </button>
          );
        })}
      </div>
    </>
  );
}

function Fill({
  ex,
  locked,
  onResult,
}: {
  ex: Extract<Exercise, { type: "fill" }>;
  locked: boolean;
  onResult: (r: boolean) => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);

  // SSR and first client render use the exact same order.
  const [opts, setOpts] = useState<string[]>(ex.options);

  useEffect(() => {
    setOpts(shuffle(ex.options));
  }, [ex]);

  return (
    <>
      <Choice
        prompt={
          <div className="mt-4">
            <p className="font-display text-[21px] italic leading-snug text-balance">
              {ex.before}{" "}
              <span className="border-b border-dashed border-primary/50 px-1 text-primary">
                {picked ?? "\u00a0\u00a0\u00a0\u00a0\u00a0\u00a0"}
              </span>{" "}
              {ex.after}
            </p>

            {ex.en && (
              <p className="mt-2 text-[13px] text-muted-foreground">
                {ex.en}
              </p>
            )}
          </div>
        }
        options={opts}
        answer={ex.answer}
        locked={locked}
        onPick={setPicked}
        onResult={onResult}
      />
    </>
  );
}

function Spell({
  ex,
  locked,
  onResult,
}: {
  ex: Extract<Exercise, { type: "spell" }>;
  locked: boolean;
  onResult: (r: boolean) => void;
}) {
  const [val, setVal] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  const hasArticle = /^(der|die|das) /.test(ex.answer);

  const submit = () =>
    val.trim() && onResult(norm(val) === norm(ex.answer));

  useEffect(() => {
    if (ex.audio) speak(ex.answer);
  }, [ex]);

  const insert = (ch: string) => {
    const el = ref.current;
    const s = el?.selectionStart ?? val.length;
    const e = el?.selectionEnd ?? val.length;

    setVal(val.slice(0, s) + ch + val.slice(e));

    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(s + ch.length, s + ch.length);
    });
  };

  return (
    <div className="mt-4">
      {ex.audio ? (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => speak(ex.answer)}
            className="btn-ink"
          >
            🔊 Play
          </button>

          <button
            type="button"
            onClick={() => speak(ex.answer, 0.6)}
            className="btn-ghost"
          >
            Slow
          </button>

          <span className="font-display text-[19px]">
            Write what you hear.
          </span>
        </div>
      ) : (
        <p className="font-display text-[21px] leading-snug">
          Write in German:{" "}
          <span className="italic text-primary">{ex.en}</span>
        </p>
      )}

      {hasArticle && (
        <p className="mt-1 text-[12px] text-muted-foreground">
          Include the article (der / die / das).
        </p>
      )}

      {locked && ex.audio && (
        <p className="mt-2 text-[13px] text-muted-foreground">
          Meaning: {ex.en}
        </p>
      )}

      <form
        className="mt-5 flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <input
          ref={ref}
          value={val}
          disabled={locked}
          onChange={(e) => setVal(e.target.value)}
          onKeyDown={(e) => {
            const ch = specialFromKey(e);
            if (ch) {
              e.preventDefault();
              insert(ch);
            }
          }}
          autoFocus
          autoComplete="off"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-xl border border-border bg-frost/80 px-4 py-3 font-mono text-[15px] outline-none focus:border-primary"
          placeholder="Type your answer…"
        />

        {!locked && (
          <button
            type="submit"
            className="btn-ink"
            disabled={!val.trim()}
          >
            Check
          </button>
        )}
      </form>

      <div className="mt-3">
        <UmlautBar onInsert={insert} disabled={locked} />
      </div>
    </div>
  );
}

function Order({
  ex,
  locked,
  onResult,
}: {
  ex: Extract<Exercise, { type: "order" }>;
  locked: boolean;
  onResult: (r: boolean) => void;
}) {
  const initialTokens = useMemo(
    () => ex.words.map((w, i) => ({ w, i })),
    [ex],
  );

  const [tokens, setTokens] = useState(initialTokens);

  useEffect(() => {
    let s = shuffle(ex.words.map((w, i) => ({ w, i })));

    if (s.every((t, i) => t.i === i) && s.length > 1) {
      s = [...s.slice(1), s[0]!];
    }

    setTokens(s);
  }, [ex]);

  const [chosen, setChosen] = useState<number[]>([]);
  const allPlaced = chosen.length === tokens.length;

  return (
    <div className="mt-4">
      <p className="text-[14px] text-muted-foreground">
        Build the sentence:{" "}
        <span className="italic text-foreground">{ex.en}</span>
      </p>

      <div className="mt-4 flex min-h-[56px] flex-wrap gap-2 rounded-2xl border border-dashed border-primary/40 bg-frost/50 p-3">
        {chosen.map((i) => (
          <button
            type="button"
            key={i}
            disabled={locked}
            onClick={() =>
              setChosen((c) => c.filter((x) => x !== i))
            }
            className="chip animate-pop bg-primary/15 text-primary ring-1 ring-primary/40"
          >
            {ex.words[i]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {tokens.map((t) =>
          chosen.includes(t.i) ? (
            <span
              key={t.i}
              aria-hidden
              className="chip pointer-events-none bg-transparent text-transparent ring-1 ring-dashed ring-border transition-all duration-300 [box-shadow:inset_0_0_0_1px_var(--border)]"
            >
              {t.w}
            </span>
          ) : (
            <button
              type="button"
              key={t.i}
              disabled={locked}
              onClick={() => setChosen((c) => [...c, t.i])}
              className="chip animate-pop"
            >
              {t.w}
            </button>
          ),
        )}
      </div>

      {!locked && (
        <button
          type="button"
          className="btn-ink mt-5"
          disabled={!allPlaced}
          onClick={() =>
            onResult(
              norm(chosen.map((i) => ex.words[i]).join(" ")) ===
                norm(ex.words.join(" ")),
            )
          }
        >
          Check
        </button>
      )}
    </div>
  );
}

function Match({
  ex,
  locked,
  onResult,
}: {
  ex: Extract<Exercise, { type: "match" }>;
  locked: boolean;
  onResult: (r: boolean) => void;
}) {
  // Same order during SSR and first client render.
  const [left, setLeft] = useState(() =>
    ex.pairs.map((p) => p[0]),
  );
  const [right, setRight] = useState(() =>
    ex.pairs.map((p) => p[1]),
  );

  useEffect(() => {
    setLeft(shuffle(ex.pairs.map((p) => p[0])));
    setRight(shuffle(ex.pairs.map((p) => p[1])));
  }, [ex]);

  const [sel, setSel] = useState<string | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const [wrong, setWrong] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);

  const pick = (en: string) => {
    if (!sel) return;

    const ok = ex.pairs.some((p) => p[0] === sel && p[1] === en);

    if (ok) {
      const nd = [...done, sel];
      setDone(nd);
      setSel(null);

      if (nd.length === ex.pairs.length) {
        onResult(mistakes === 0);
      }
    } else {
      setMistakes((m) => m + 1);
      setWrong(en);
      setTimeout(() => setWrong(null), 350);
    }
  };

  const doneEn = done.map(
    (d) => ex.pairs.find((p) => p[0] === d)![1],
  );

  return (
    <div className="mt-4">
      <p className="text-[14px] text-muted-foreground">
        Tap a German word, then its meaning.
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="space-y-2">
          {left.map((de) => (
            <button
              type="button"
              key={de}
              disabled={locked || done.includes(de)}
              onClick={() => setSel(de)}
              className={`w-full rounded-xl px-3 py-2.5 text-left text-[14px] font-medium transition ${
                done.includes(de)
                  ? "bg-sea/15 text-sea"
                  : sel === de
                    ? "bg-primary/15 text-primary ring-1 ring-primary/40"
                    : "bg-sky/20 hover:bg-sky/30"
              }`}
            >
              {de}
            </button>
          ))}
        </div>

        <div className="space-y-2">
          {right.map((en) => (
            <button
              type="button"
              key={en}
              disabled={locked || doneEn.includes(en)}
              onClick={() => pick(en)}
              className={`w-full rounded-xl px-3 py-2.5 text-left text-[14px] transition ${
                doneEn.includes(en)
                  ? "bg-sea/15 text-sea"
                  : wrong === en
                    ? "animate-shake bg-destructive/10 text-destructive"
                    : "bg-muted hover:bg-primary/10"
              }`}
            >
              {en}
            </button>
          ))}
        </div>
      </div>

      {mistakes > 0 && (
        <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
          {mistakes} mistake{mistakes > 1 ? "s" : ""}
        </p>
      )}
    </div>
  );
}