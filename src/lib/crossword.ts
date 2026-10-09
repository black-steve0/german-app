export type Placed = { word: string; clue: string; row: number; col: number; dir: "across" | "down"; num: number };
type Cell = { ch: string; dirs: Set<string> };

export function buildCrossword(entries: { word: string; clue: string }[], max = 9): { placed: Placed[]; rows: number; cols: number } {
  const words = [...entries].sort((a, b) => b.word.length - a.word.length);
  const grid = new Map<string, Cell>();
  const k = (r: number, c: number) => `${r},${c}`;
  const placed: Omit<Placed, "num">[] = [];

  const can = (w: string, r: number, c: number, dir: "across" | "down") => {
    const dr = dir === "down" ? 1 : 0;
    const dc = dir === "across" ? 1 : 0;
    if (grid.has(k(r - dr, c - dc)) || grid.has(k(r + dr * w.length, c + dc * w.length))) return false;
    let hits = 0;
    for (let i = 0; i < w.length; i++) {
      const rr = r + dr * i, cc = c + dc * i;
      const cell = grid.get(k(rr, cc));
      if (cell) {
        if (cell.ch !== w[i] || cell.dirs.has(dir)) return false;
        hits++;
      } else if (grid.has(k(rr + dc, cc + dr)) || grid.has(k(rr - dc, cc - dr))) return false;
    }
    return hits > 0;
  };
  const put = (w: string, clue: string, r: number, c: number, dir: "across" | "down") => {
    for (let i = 0; i < w.length; i++) {
      const key = k(r + (dir === "down" ? i : 0), c + (dir === "across" ? i : 0));
      const cell = grid.get(key) ?? { ch: w[i]!, dirs: new Set<string>() };
      cell.dirs.add(dir);
      grid.set(key, cell);
    }
    placed.push({ word: w, clue, row: r, col: c, dir });
  };

  for (const { word, clue } of words) {
    if (placed.length >= max) break;
    if (placed.some((p) => p.word === word)) continue;
    if (!placed.length) {
      put(word, clue, 0, 0, "across");
      continue;
    }
    let done = false;
    for (const p of placed) {
      if (done) break;
      for (let i = 0; i < p.word.length && !done; i++) {
        for (let j = 0; j < word.length && !done; j++) {
          if (p.word[i] !== word[j]) continue;
          const dir = p.dir === "across" ? "down" : "across";
          const pr = p.row + (p.dir === "down" ? i : 0);
          const pc = p.col + (p.dir === "across" ? i : 0);
          const r = dir === "down" ? pr - j : pr;
          const c = dir === "across" ? pc - j : pc;
          if (can(word, r, c, dir)) {
            put(word, clue, r, c, dir);
            done = true;
          }
        }
      }
    }
  }

  const minR = Math.min(...placed.map((p) => p.row));
  const minC = Math.min(...placed.map((p) => p.col));
  const norm = placed.map((p) => ({ ...p, row: p.row - minR, col: p.col - minC }));
  const rows = Math.max(...norm.map((p) => p.row + (p.dir === "down" ? p.word.length : 1)));
  const cols = Math.max(...norm.map((p) => p.col + (p.dir === "across" ? p.word.length : 1)));
  const starts = [...new Set(norm.map((p) => p.row * 100 + p.col))].sort((a, b) => a - b);
  return { placed: norm.map((p) => ({ ...p, num: starts.indexOf(p.row * 100 + p.col) + 1 })), rows, cols };
}
