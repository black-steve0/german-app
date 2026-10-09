import { createFileRoute, Link } from "@tanstack/react-router";
import { Panel } from "@/components/AppShell";
import { LESSONS, LEVELS, lessonsByLevel } from "@/lib/content";
import { useDB } from "@/lib/store";

export const Route = createFileRoute("/path")({
  head: () => ({
    meta: [
      { title: "Your path A1 → B1 · Sprachweg" },
      { name: "description", content: "All German lessons from A1 to B1: vocabulary, grammar, reading and phrases." },
      { property: "og:title", content: "Your path A1 → B1 · Sprachweg" },
      { property: "og:description", content: "Structured German lessons from beginner to intermediate." },
    ],
  }),
  component: PathPage,
});

const LEVEL_NAME = { A1: "Beginner", A2: "Elementary", B1: "Intermediate" };

function PathPage() {
  const db = useDB();
  const nextId = LESSONS.find((l) => !db.completed[l.id])?.id;
  return (
    <div className="space-y-5">
      {LEVELS.map((lv, li) => (
        <Panel key={lv} delay={li * 80} className="p-7">
          <div className="flex items-baseline justify-between">
            <div>
              <div className="eyebrow">Level {lv}</div>
              <h2 className="mt-1 font-display text-[28px] font-semibold">{LEVEL_NAME[lv]}</h2>
            </div>
            <span className="font-mono text-[11px] text-muted-foreground">
              {lessonsByLevel(lv).filter((l) => db.completed[l.id]).length}/{lessonsByLevel(lv).length}
            </span>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {lessonsByLevel(lv).map((l) => {
              const done = db.completed[l.id];
              const isNext = l.id === nextId;
              return (
                <Link
                  key={l.id}
                  to="/lesson/$id"
                  params={{ id: l.id }}
                  className={`group rounded-2xl border p-4 transition-colors ${isNext ? "border-primary/40 bg-primary/10" : "border-frost/50 bg-sky/15 hover:bg-sky/25"}`}
                >
                  <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.15em]">
                    <span className="text-primary">Lektion {l.n}</span>
                    <span className={done ? "text-sea" : "text-muted-foreground"}>{done ? `✓ ${done.score}%` : isNext ? "Next" : ""}</span>
                  </div>
                  <div className="mt-2 font-display text-[18px] font-semibold leading-tight">{l.titleDe}</div>
                  <div className="text-[12px] text-muted-foreground">{l.title}</div>
                  <div className="mt-3 text-[11px] text-foreground/60">Focus: {l.focus}</div>
                </Link>
              );
            })}
          </div>
        </Panel>
      ))}
    </div>
  );
}
