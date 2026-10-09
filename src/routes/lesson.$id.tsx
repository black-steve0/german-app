import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Panel } from "@/components/AppShell";
import { Runner } from "@/components/Runner";
import { buildLessonExercises, lessonById, lessonCardIds, LESSONS, meaningQuestion, shuffle, spellQuestion } from "@/lib/content";
import { completeLesson, dueCards, useDB } from "@/lib/store";

export const Route = createFileRoute("/lesson/$id")({
  loader: ({ params }) => {
    const lesson = lessonById(params.id);
    if (!lesson) throw notFound();
    return { lesson };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `Lektion ${loaderData?.lesson.n}: ${loaderData?.lesson.titleDe} · Sprachweg` },
      { name: "description", content: `German ${loaderData?.lesson.level} lesson — ${loaderData?.lesson.title}: vocabulary, focus (${loaderData?.lesson.focus}), reading and phrases.` },
      { property: "og:title", content: `Lektion ${loaderData?.lesson.n}: ${loaderData?.lesson.titleDe}` },
      { property: "og:description", content: `German ${loaderData?.lesson.level} lesson — ${loaderData?.lesson.title}.` },
    ],
  }),
  component: LessonPage,
});

type Tab = "vocab" | "grammar" | "reading" | "phrases";
type Stage = "learn" | "practice" | "done" | "test" | "testdone";

function LessonPage() {
  const { lesson } = Route.useLoaderData();
  const db = useDB();
  const [stage, setStage] = useState<Stage>("learn");
  const [tab, setTab] = useState<Tab>("vocab");
  const [showEn, setShowEn] = useState(false);
  const [score, setScore] = useState(0);
  const [runId, setRunId] = useState(0);
  const [testRunId, setTestRunId] = useState(0);
  const [testResult, setTestResult] = useState<{ c: number; t: number } | null>(null);

  const items = useMemo(() => {
    const own = new Set(lessonCardIds(lesson));
    const warm = shuffle(dueCards(db).filter((c) => !own.has(c.id)))
      .slice(0, 3)
      .map((c) => ({ ex: meaningQuestion(c.id)!, tag: "Warm-up review" }));
    return [...warm, ...buildLessonExercises(lesson).map((ex) => ({ ex }))];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson, runId]);

  // Test: every word and phrase of this lesson, each one typed by hand.
  const testItems = useMemo(
    () =>
      shuffle(
        lessonCardIds(lesson)
          .map((id) => spellQuestion(id))
          .filter(Boolean)
          .map((ex) => ({ ex: ex! })),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lesson, testRunId],
  );

  const startTest = () => { setTestRunId((r) => r + 1); setTestResult(null); setStage("test"); };

  const nextLesson = LESSONS[LESSONS.indexOf(lesson) + 1];
  const inPractice = stage === "practice" || stage === "done";
  const inTest = stage === "test" || stage === "testdone";

  return (
    <div className="grid grid-cols-12 gap-5">
      <Panel className="col-span-12 p-8 lg:col-span-4">
        <div className="eyebrow">Lektion {lesson.n} · {lesson.level}</div>
        <h1 className="mt-2 font-display text-[34px] font-semibold leading-tight">{lesson.titleDe}</h1>
        <p className="text-[14px] text-muted-foreground">{lesson.title}</p>
        <div className="mt-5 space-y-1.5 font-mono text-[11px] text-foreground/60">
          <div>{lesson.vocab.length} words · {lesson.phrases.length} phrases</div>
          <div>Focus · {lesson.focus}</div>
          {db.completed[lesson.id] && <div className="text-sea">Best score {db.completed[lesson.id]?.score}%</div>}
        </div>
        <div className="mt-6 flex flex-col gap-2">
          <button onClick={() => setStage("learn")} className={`rounded-xl px-4 py-2.5 text-left text-[13px] font-medium ${stage === "learn" ? "bg-primary/15 text-primary" : "bg-muted"}`}>1 · Learn</button>
          <button onClick={() => { setRunId((r) => r + 1); setStage("practice"); }} className={`rounded-xl px-4 py-2.5 text-left text-[13px] font-medium ${inPractice ? "bg-primary/15 text-primary" : "bg-muted"}`}>2 · Practice</button>
          <button onClick={startTest} className={`rounded-xl px-4 py-2.5 text-left text-[13px] font-medium ${inTest ? "bg-primary/15 text-primary" : "bg-muted"}`}>3 · Test</button>
        </div>
        <Link to="/path" className="mt-6 inline-block text-[12px] text-muted-foreground hover:text-primary">← All lessons</Link>
      </Panel>

      <Panel className="col-span-12 p-8 lg:col-span-8" delay={80}>
        {stage === "learn" && (
          <>
            <div className="flex flex-wrap gap-2">
              {(["vocab", "grammar", "reading", "phrases"] as Tab[]).map((t) => (
                <button key={t} onClick={() => setTab(t)} className={`chip capitalize ${tab === t ? "bg-primary/15 text-primary ring-1 ring-primary/40" : ""}`}>
                  {t === "vocab" ? "Vocabulary" : t}
                </button>
              ))}
            </div>

            {tab === "vocab" && (
              <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
                {lesson.vocab.map((v) => (
                  <div key={v.de} className="rounded-xl bg-sky/20 px-4 py-3">
                    <div className="font-display text-[18px] font-semibold">{v.de}</div>
                    <div className="text-[13px] text-muted-foreground">{v.en}</div>
                  </div>
                ))}
              </div>
            )}

            {tab === "grammar" && (
              <div className="mt-6">
                <h2 className="font-display text-[22px] font-semibold">{lesson.grammar.title}</h2>
                <ul className="mt-3 space-y-2 text-[14px] leading-relaxed">
                  {lesson.grammar.points.map((p) => (
                    <li key={p} className="flex gap-2"><span className="text-primary">—</span>{p}</li>
                  ))}
                </ul>
                <div className="mt-5 space-y-2">
                  {lesson.grammar.examples.map((e) => (
                    <div key={e.de} className="rounded-xl border-l-2 border-primary bg-frost/60 px-4 py-2.5">
                      <div className="font-display italic">{e.de}</div>
                      <div className="text-[12px] text-muted-foreground">{e.en}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === "reading" && (
              <div className="mt-6">
                <h2 className="font-display text-[22px] font-semibold">{lesson.reading.title}</h2>
                <p className="mt-3 font-display text-[18px] leading-relaxed">{lesson.reading.text}</p>
                <button onClick={() => setShowEn((s) => !s)} className="mt-4 text-[12px] font-medium text-primary">
                  {showEn ? "Hide translation" : "Show translation"}
                </button>
                {showEn && <p className="mt-2 text-[14px] text-muted-foreground">{lesson.reading.en}</p>}
                <p className="mt-4 font-mono text-[11px] text-muted-foreground">A question about this text appears in practice.</p>
              </div>
            )}

            {tab === "phrases" && (
              <div className="mt-6 space-y-2.5">
                {lesson.phrases.map((p) => (
                  <div key={p.de} className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-sky/15 px-4 py-3">
                    <span className="font-display text-[17px] font-semibold">{p.de}</span>
                    <span className="text-[13px] text-muted-foreground">{p.en}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-8 flex justify-end">
              <button className="btn-ink" onClick={() => { setRunId((r) => r + 1); setStage("practice"); }}>Start practice →</button>
            </div>
          </>
        )}

        {stage === "practice" && (
          <Runner
            key={runId}
            items={items}
            onFinish={(c, t) => {
              const s = Math.round((c / t) * 100);
              setScore(s);
              completeLesson(lesson.id, s, lessonCardIds(lesson));
              setStage("done");
            }}
          />
        )}

        {stage === "done" && (
          <div className="py-6 text-center">
            <div className="eyebrow text-sea">Lektion geschafft</div>
            <div className="mt-3 font-display text-[64px] font-semibold leading-none">{score}%</div>
            <p className="mx-auto mt-4 max-w-sm text-[14px] text-muted-foreground">
              {lesson.vocab.length + lesson.phrases.length} words and phrases were added to your review deck. They'll come back right when you're about to forget them.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <button className="btn-ink" onClick={startTest}>Take the test →</button>
              {nextLesson && <Link to="/lesson/$id" params={{ id: nextLesson.id }} className="btn-ghost">Next: {nextLesson.titleDe} →</Link>}
              <button className="btn-ghost" onClick={() => { setRunId((r) => r + 1); setStage("practice"); }}>Practice again</button>
              <Link to="/review" className="btn-ghost">Review now</Link>
            </div>
          </div>
        )}

        {stage === "test" && (
          <>
            <div className="mb-4 eyebrow">Test · every answer typed</div>
            <Runner
              key={`test-${testRunId}`}
              items={testItems}
              onFinish={(c, t) => { setTestResult({ c, t }); setStage("testdone"); }}
            />
          </>
        )}

        {stage === "testdone" && testResult && (
          <div className="py-6 text-center">
            <div className="eyebrow text-sea">Test beendet</div>
            <div className="mt-3 font-display text-[64px] font-semibold leading-none">
              {testResult.t ? Math.round((testResult.c / testResult.t) * 100) : 0}%
            </div>
            <p className="mt-2 font-mono text-[12px] text-muted-foreground">{testResult.c}/{testResult.t} correct</p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <button className="btn-ink" onClick={startTest}>Retake test</button>
              {nextLesson && <Link to="/lesson/$id" params={{ id: nextLesson.id }} className="btn-ghost">Next: {nextLesson.titleDe} →</Link>}
              <button className="btn-ghost" onClick={() => setStage("learn")}>Back to learn</button>
            </div>
          </div>
        )}
      </Panel>
    </div>
  );
}