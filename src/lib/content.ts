import type { DictEntry } from "@/lib/wordbank";

export type Level = "A1" | "A2" | "B1";
export const LEVELS: Level[] = ["A1", "A2", "B1"];

export type Item = { de: string; en: string };

export type Exercise =
  | { type: "mc"; prompt: string; options: string[]; answer: string; cardId?: string }
  | { type: "fill"; before: string; after: string; options: string[]; answer: string; en?: string }
  | { type: "spell"; en: string; answer: string; cardId?: string; audio?: boolean }
  | { type: "order"; words: string[]; en: string }
  | { type: "match"; pairs: [string, string][] };

export type Lesson = {
  id: string;
  level: Level;
  n: number;
  title: string;
  titleDe: string;
  focus: string;
  vocab: Item[];
  phrases: Item[];
  grammar: { title: string; points: string[]; examples: Item[] };
  reading: { title: string; text: string; en: string; question: { q: string; options: string[]; answer: string } };
  extra: Exercise[];
};

import lessonsData from "@/data/lessons.json";
import wordleData from "@/data/wordle.json";
import crosswordData from "@/data/crossword.json";
import clozeData from "@/data/cloze.json";
import words_a1 from "@/data/words-a1.json";

// Content lives in src/data/*.json — add lessons, words and sentences there.
export const LESSONS = lessonsData as Lesson[];
export const WORDLE_WORDS = wordleData as Record<Level, Item[]>;
export const CROSSWORD_EXTRA = crosswordData as Record<Level, { word: string; clue: string }[]>;
export const CLOZE_EXTRA = clozeData as Record<Level, Omit<Extract<Exercise, { type: "fill" }>, "type">[]>;
export const WORDS_A1 = words_a1 as DictEntry[];

export function lessonById(id: string) {
  return LESSONS.find((l) => l.id === id);
}

export function lessonsByLevel(level: Level) {
  return LESSONS.filter((l) => l.level === level);
}

/** Card id helpers: lessonId:v:index or lessonId:p:index */
export function cardItem(cardId: string): (Item & { lesson: Lesson; kind: "word" | "phrase" }) | undefined {
  const [lid = "", kind, idx = "0"] = cardId.split(":");
  const lesson = lessonById(lid);
  if (!lesson) return;
  const item = kind === "v" ? lesson.vocab[+idx] : lesson.phrases[+idx];
  if (!item) return;
  return { ...item, lesson, kind: kind === "v" ? "word" : "phrase" };
}

export function lessonCardIds(l: Lesson) {
  return [...l.vocab.map((_, i) => `${l.id}:v:${i}`), ...l.phrases.map((_, i) => `${l.id}:p:${i}`)];
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export function allItems() {
  return LESSONS.flatMap((l) => [...l.vocab, ...l.phrases]);
}

export function meaningQuestion(cardId: string): Exercise | undefined {
  const it = cardItem(cardId);
  if (!it) return;
  const pool = it.kind === "word" ? LESSONS.flatMap((l) => l.vocab) : LESSONS.flatMap((l) => l.phrases);
  const distract = shuffle(pool.filter((p) => p.en !== it.en)).slice(0, 3).map((p) => p.en);
  return { type: "mc", prompt: `What does “${it.de}” mean?`, options: shuffle([it.en, ...distract]), answer: it.en, cardId };
}

export function spellQuestion(cardId: string): Exercise | undefined {
  const it = cardItem(cardId);
  if (!it) return;
  return { type: "spell", en: it.en, answer: it.de, cardId };
}

/** Build the practice sequence for a lesson. */
export function buildLessonExercises(l: Lesson): Exercise[] {
  const ids = l.vocab.map((_, i) => `${l.id}:v:${i}`);
  const [a, b, c, d] = shuffle(ids) as [string, string, string, string];
  const out: Exercise[] = [
    meaningQuestion(a)!,
    { type: "match", pairs: shuffle(l.vocab).slice(0, 4).map((v) => [v.de, v.en] as [string, string]) },
    l.extra[0]!,
    spellQuestion(b)!,
    l.extra[1]!,
    meaningQuestion(`${l.id}:p:${Math.floor(Math.random() * l.phrases.length)}`)!,
    { type: "mc", prompt: l.reading.question.q, options: shuffle(l.reading.question.options), answer: l.reading.question.answer },
    l.extra[2]!,
    spellQuestion(c)!,
    meaningQuestion(d)!,
  ];
  return out.filter(Boolean);
}

/** Strip article for game words. */
export function bareWord(de: string) {
  return de.replace(/^(der|die|das|sich)\s+/i, "").split(" ")[0] ?? de;
}
