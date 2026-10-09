import { useSyncExternalStore } from "react";
import { cardItem } from "./content";

/** Local database persisted in localStorage. */
export type Card = { id: string; added: number; due: number; interval: number; ease: number; reps: number; lapses: number };
export type DB = {
  version: 1;
  completed: Record<string, { score: number; at: number }>;
  cards: Record<string, Card>;
  xp: number;
  streak: { count: number; last: string };
  games: { wordle: number; crossword: number; cloze: number };
};

const KEY = "sprachweg-db-v1";
const DAY = 86400000;
const EMPTY: DB = { version: 1, completed: {}, cards: {}, xp: 0, streak: { count: 0, last: "" }, games: { wordle: 0, crossword: 0, cloze: 0 } };

let cache: DB | null = null;
const listeners = new Set<() => void>();

function load(): DB {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    cache = raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache!;
}

function save(next: DB) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* ignore quota */
  }
  listeners.forEach((l) => l());
}

export function update(fn: (db: DB) => DB) {
  save(fn(load()));
}

export function useDB(): DB {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    load,
    () => EMPTY,
  );
}

const today = () => new Date().toISOString().slice(0, 10);

function bumpStreak(db: DB): DB["streak"] {
  const t = today();
  if (db.streak.last === t) return db.streak;
  const y = new Date(Date.now() - DAY).toISOString().slice(0, 10);
  return { count: db.streak.last === y ? db.streak.count + 1 : 1, last: t };
}

export function addXP(n: number) {
  update((db) => ({ ...db, xp: db.xp + n, streak: bumpStreak(db) }));
}

export function addCards(ids: string[]) {
  update((db) => {
    const cards = { ...db.cards };
    const now = Date.now();
    for (const id of ids) if (!cards[id]) cards[id] = { id, added: now, due: now, interval: 0, ease: 2.5, reps: 0, lapses: 0 };
    return { ...db, cards };
  });
}

/** grade: 1 again, 2 hard, 3 good, 4 easy */
export function reviewCard(id: string, grade: 1 | 2 | 3 | 4) {
  update((db) => {
    const c = db.cards[id];
    if (!c) return db;
    let { interval, ease, reps, lapses } = c;
    if (grade === 1) {
      interval = 0;
      ease = Math.max(1.3, ease - 0.2);
      lapses++;
      reps = 0;
    } else if (grade === 2) {
      interval = Math.max(1, interval * 1.2);
      ease = Math.max(1.3, ease - 0.15);
      reps++;
    } else {
      interval = reps === 0 ? 1 : reps === 1 ? 3 : interval * ease;
      if (grade === 4) {
        interval *= 1.3;
        ease += 0.15;
      }
      reps++;
    }
    const due = grade === 1 ? Date.now() + 10 * 60000 : Date.now() + interval * DAY;
    return { ...db, xp: db.xp + 2, streak: bumpStreak(db), cards: { ...db.cards, [id]: { ...c, interval, ease, reps, lapses, due } } };
  });
}

export function completeLesson(id: string, score: number, cardIds: string[]) {
  addCards(cardIds);
  update((db) => ({
    ...db,
    xp: db.xp + 20 + score,
    streak: bumpStreak(db),
    completed: { ...db.completed, [id]: { score: Math.max(score, db.completed[id]?.score ?? 0), at: Date.now() } },
  }));
}

export function recordGame(kind: keyof DB["games"], xp: number) {
  update((db) => ({ ...db, xp: db.xp + xp, streak: bumpStreak(db), games: { ...db.games, [kind]: db.games[kind] + 1 } }));
}

export function resetDB() {
  save(EMPTY);
}

export function dueCards(db: DB, now = Date.now()) {
  return Object.values(db.cards)
    .filter((c) => c.due <= now && cardItem(c.id))
    .sort((a, b) => a.due - b.due);
}

export function strength(c: Card) {
  if (c.reps === 0) return 0;
  return Math.min(4, Math.ceil(Math.log2(c.interval + 1)));
}

export function relTime(ts: number) {
  const d = Math.round((Date.now() - ts) / DAY);
  if (d <= 0) return "today";
  if (d === 1) return "1 day ago";
  return `${d} days ago`;
}
