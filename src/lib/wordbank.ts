import { useSyncExternalStore } from "react";
import wordsA1 from "@/data/words-a1.json";
// import wordsA2 from "@/data/words-a2.json";
// import wordsB1 from "@/data/words-b1.json";

/* ───────────────────────── Types ───────────────────────── */

export type Grade = 1 | 2 | 3 | 4;
export const WORD_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type WordLevel = (typeof WORD_LEVELS)[number];
export const WORD_POS = ["Noun", "Verb", "Adjective", "Adverb", "Preposition", "Conjunction", "Pronoun", "Phrase", "Other"] as const;
export const ARTICLES = ["der", "die", "das", "der/die", "der/das", "die/das"] as const;

export interface Bank {
  id: string;
  name: string;
  createdAt: number;
}

export interface Word {
  id: string;
  bankId: string;
  lemma: string;
  article: string; // "" | der | die | das
  plural: string;
  pos: string;
  level: WordLevel;
  ipa: string;
  definition: string;
  example: string; // German sentence
  exampleEn: string;
  srcId: string | null; // id in the dictionary json, if picked from a suggestion
  createdAt: number;
  // spaced repetition
  due: number;
  interval: number; // days
  ease: number;
  reps: number;
  lapses: number;
}

export interface WordDB {
  banks: Record<string, Bank>;
  words: Record<string, Word>;
}

export type NewWord = Pick<Word, "bankId" | "lemma" | "definition"> &
  Partial<Pick<Word, "article" | "plural" | "pos" | "level" | "ipa" | "example" | "exampleEn" | "srcId">>;

/* ───────────────────────── Local DB (localStorage) ───────────────────────── */

const KEY = "sprachweg.wordbank.v1";
const EMPTY: WordDB = { banks: {}, words: {} };
const listeners = new Set<() => void>();
let state: WordDB | null = null;

const uid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));

function load(): WordDB {
  let db: WordDB = { banks: {}, words: {} };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (p && typeof p === "object") db = { banks: p.banks ?? {}, words: p.words ?? {} };
    }
  } catch {
    /* corrupted or blocked storage — start fresh */
  }
  if (!Object.keys(db.banks).length) {
    const id = uid();
    db.banks[id] = { id, name: "My words", createdAt: Date.now() };
  }
  return db;
}

function get(): WordDB {
  if (typeof window === "undefined") return EMPTY;
  if (!state) {
    state = load();
    window.addEventListener("storage", (e) => {
      if (e.key === KEY) {
        state = load();
        listeners.forEach((l) => l());
      }
    });
  }
  return state;
}

function commit(next: WordDB) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* quota / private mode — keep in memory */
  }
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useWordDB(): WordDB {
  return useSyncExternalStore(subscribe, get, () => EMPTY);
}

/* ───────────────────────── Banks ───────────────────────── */

export function addBank(name: string): string {
  const db = get();
  const id = uid();
  commit({ ...db, banks: { ...db.banks, [id]: { id, name: name.trim() || "Untitled bank", createdAt: Date.now() } } });
  return id;
}

export function renameBank(id: string, name: string) {
  const db = get();
  if (!db.banks[id] || !name.trim()) return;
  commit({ ...db, banks: { ...db.banks, [id]: { ...db.banks[id], name: name.trim() } } });
}

export function deleteBank(id: string) {
  const db = get();
  if (Object.keys(db.banks).length <= 1) return; // always keep one bank
  const banks = { ...db.banks };
  delete banks[id];
  const words = Object.fromEntries(Object.entries(db.words).filter(([, w]) => w.bankId !== id));
  commit({ banks, words });
}

/* ───────────────────────── Words ───────────────────────── */

export function addWord(input: NewWord): { ok: true; id: string } | { ok: false; error: string } {
  const db = get();
  const parsed = splitArticle(input.lemma);
  const lemma = parsed.lemma;
  const article = input.article || parsed.article;
  const definition = input.definition.trim();
  if (!db.banks[input.bankId]) return { ok: false, error: "Choose a bank first." };
  if (!lemma) return { ok: false, error: "Enter a German word." };
  if (!definition) return { ok: false, error: "Add a meaning so you can review it." };
  const dup = Object.values(db.words).some((w) => w.bankId === input.bankId && fold(w.lemma) === fold(lemma));
  if (dup) return { ok: false, error: `“${lemma}” is already in this bank.` };

  const id = uid();
  const word: Word = {
    id,
    bankId: input.bankId,
    lemma,
    article: input.article ?? "",
    plural: input.plural?.trim() ?? "",
    pos: input.pos ?? "Other",
    level: input.level ?? "A1",
    ipa: input.ipa?.trim() ?? "",
    definition,
    example: input.example?.trim() ?? "",
    exampleEn: input.exampleEn?.trim() ?? "",
    srcId: input.srcId ?? null,
    createdAt: Date.now(),
    due: Date.now(),
    interval: 0,
    ease: 2.3,
    reps: 0,
    lapses: 0,
  };
  commit({ ...db, words: { ...db.words, [id]: word } });
  return { ok: true, id };
}

export function deleteWord(id: string) {
  const db = get();
  const words = { ...db.words };
  delete words[id];
  commit({ ...db, words });
}

/* ───────────────────────── Spaced repetition ───────────────────────── */

const DAY = 864e5;

export function reviewWord(id: string, grade: Grade) {
  const db = get();
  const w = db.words[id];
  if (!w) return;
  const now = Date.now();
  let { interval, ease, reps, lapses } = w;
  let due: number;

  if (grade === 1) {
    reps = 0;
    lapses += 1;
    ease = Math.max(1.3, ease - 0.2);
    interval = 0;
    due = now + 10 * 60e3; // see it again in 10 minutes
  } else {
    ease = Math.min(3, Math.max(1.3, ease + (grade === 2 ? -0.15 : grade === 4 ? 0.15 : 0)));
    const base = reps === 0 ? 1 : reps === 1 ? 3 : interval * ease;
    const factor = grade === 2 ? 0.6 : grade === 4 ? 1.4 : 1;
    interval = Math.max(1, Math.round(base * factor));
    reps += 1;
    due = now + interval * DAY;
  }
  commit({ ...db, words: { ...db.words, [id]: { ...w, interval, ease, reps, lapses, due } } });
}

export function bankWords(db: WordDB, bankId: string): Word[] {
  return Object.values(db.words)
    .filter((w) => w.bankId === bankId)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function dueWords(db: WordDB, bankId: string): Word[] {
  const now = Date.now();
  return bankWords(db, bankId)
    .filter((w) => w.due <= now)
    .sort((a, b) => a.due - b.due);
}

export function weakestWords(db: WordDB, bankId: string, n = 10): Word[] {
  return bankWords(db, bankId)
    .sort((a, b) => a.interval - b.interval || b.lapses - a.lapses)
    .slice(0, n);
}

/** 0 (new) … 4 (well known) */
export function wordStrength(w: Word): 0 | 1 | 2 | 3 | 4 {
  if (w.reps === 0) return 0;
  if (w.interval < 3) return 1;
  if (w.interval < 10) return 2;
  if (w.interval < 30) return 3;
  return 4;
}

export const displayWord = (w: Pick<Word, "article" | "lemma">) => (w.article ? `${w.article} ${w.lemma}` : w.lemma);

/* ───────────────────────── Dictionary suggestions ───────────────────────── */

export interface DictEntry {
  id: string;
  lemma: string;
  cefr_level: WordLevel;
  pos: string;
  ipa: string;
  definition_target: string;
  article?: string;
  plural?: string;
  example_de?: string;
  example_en?: string;
}

const DICT_FILES = ["a1", "a2", "b1"];
// const DICTIONARY = [...wordsA1, ...wordsA2, ...wordsB1] as unknown as DictEntry[];
const DICTIONARY = [...wordsA1,] as unknown as DictEntry[];
let dictPromise: Promise<DictEntry[]> | null = null;

/** Loads /data/words-a1.json, words-a2.json, words-b1.json (put them in your `public/data/` folder). */
export function loadDictionary(): Promise<DictEntry[]> {
  return Promise.resolve(DICTIONARY);
}
/** Lowercase, strip diacritics, ß→ss, drop a leading article / "sich" so "uber", "Haus" and "das haus" all match. */
export function fold(s: string): string {
  return s
    .toLowerCase()
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/^(?:(?:der|die|das)(?:\s*\/\s*(?:der|die|das))*|sich)\s+/, "")
    .trim();
}

export function searchDictionary(entries: DictEntry[], query: string, limit = 6): DictEntry[] {
  const q = fold(query);
  if (!q) return [];
  const scored: { e: DictEntry; s: number }[] = [];
  for (const e of entries) {
    const l = fold(e.lemma);
    let s = -1;
    if (l === q) s = 0;
    else if (l.startsWith(q)) s = 1;
    else if (l.includes(q)) s = 2;
    else if (q.length >= 3 && e.definition_target.toLowerCase().split(/\W+/).includes(query.trim().toLowerCase())) s = 3; // English → German lookup
    if (s >= 0) scored.push({ e, s });
  }
  return scored
    .sort((a, b) => a.s - b.s || a.e.cefr_level.localeCompare(b.e.cefr_level) || a.e.lemma.length - b.e.lemma.length)
    .slice(0, limit)
    .map((x) => x.e);
}

const ART_RE = /^((?:der|die|das)(?:\s*\/\s*(?:der|die|das))*)\s+(.+)$/i;

/** "das Haus" → { article: "das", lemma: "Haus" }, "der/die Student" → { article: "der/die", lemma: "Student" } */
export function splitArticle(s: string): { article: string; lemma: string } {
  const m = s.trim().match(ART_RE);
  if (!m) return { article: "", lemma: s.trim() };
  return { article: m[1].toLowerCase().replace(/\s+/g, ""), lemma: m[2].trim() };
}