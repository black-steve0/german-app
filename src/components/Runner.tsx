import { useState } from "react";
import type { Exercise } from "@/lib/content";
import { reviewCard, useDB } from "@/lib/store";
import { ExerciseCard } from "./ExerciseCard";

type Q = { ex: Exercise; tag?: string; retry?: boolean };

/** Runs a list of exercises; wrong answers come back once at the end. Card-linked answers update the review schedule. */
export function Runner({ items, onFinish }: { items: Q[]; onFinish: (correct: number, total: number) => void }) {
  const db = useDB();
  const [queue, setQueue] = useState(items);
  const [i, setI] = useState(0);
  const [correct, setCorrect] = useState(0);
  const total = items.length;
  const q = queue[i];
  if (!q) return null;

  const done = (ok: boolean) => {
    const cid = "cardId" in q.ex ? q.ex.cardId : undefined;
    if (cid && db.cards[cid]) reviewCard(cid, ok ? 3 : 1);
    const nq = !ok && !q.retry ? [...queue, { ...q, retry: true, tag: "Second try" }] : queue;
    const nc = ok && !q.retry ? correct + 1 : correct;
    setCorrect(nc);
    if (i + 1 >= nq.length) onFinish(nc, total);
    else {
      setQueue(nq);
      setI(i + 1);
    }
  };

  return (
    <div>
      <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${(i / queue.length) * 100}%` }} />
      </div>
      <ExerciseCard key={i} ex={q.ex} tag={q.tag ?? `${i + 1} / ${queue.length}`} onDone={done} />
    </div>
  );
}
