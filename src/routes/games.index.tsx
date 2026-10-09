import { createFileRoute, Link } from "@tanstack/react-router";
import { Panel } from "@/components/AppShell";
import { useDB } from "@/lib/store";

export const Route = createFileRoute("/games/")({
  head: () => ({
    meta: [
      { title: "German word games · Sprachweg" },
      { name: "description", content: "Crossword, Wortle and a fill-in-the-blank blitz using words from your German level." },
      { property: "og:title", content: "German word games · Sprachweg" },
      { property: "og:description", content: "Play crosswords and word guessing games with A1–B1 German vocabulary." },
    ],
  }),
  component: Games,
});

const GAMES = [
  { to: "/games/crossword", key: "crossword", n: "Kreuzworträtsel", d: "A crossword built from your level's vocabulary. Clues are in English.", tiles: "KREUZ" },
  { to: "/games/wordle", key: "wordle", n: "Wortle", d: "Guess the five-letter German word in six tries.", tiles: "APFEL" },
  { to: "/games/cloze", key: "cloze", n: "Lückentext Blitz", d: "60 seconds. Fill as many gaps as you can.", tiles: "BLITZ" },
] as const;

function Games() {
  const db = useDB();
  return (
    <div className="grid gap-5 md:grid-cols-3">
      {GAMES.map((g, i) => (
        <Panel key={g.to} delay={i * 80} className="flex flex-col">
          <div className="eyebrow">Spiel · A1–B1</div>
          <div className="mt-4 flex gap-1.5">
            {g.tiles.split("").map((c, j) => (
              <span key={j} className={`grid size-9 place-items-center rounded-[8px] font-mono text-[13px] font-medium ${j % 2 ? "bg-sea/25 text-sea" : "bg-sky/30"}`}>{c}</span>
            ))}
          </div>
          <h2 className="mt-5 font-display text-[22px] font-semibold">{g.n}</h2>
          <p className="mt-1 flex-1 text-[13px] text-muted-foreground">{g.d}</p>
          <div className="mt-5 flex items-center justify-between">
            <Link to={g.to} className="btn-ink">Play →</Link>
            <span className="font-mono text-[10px] text-muted-foreground">played {db.games[g.key]}×</span>
          </div>
        </Panel>
      ))}
    </div>
  );
}
