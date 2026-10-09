import { LEVELS, type Level } from "@/lib/content";

export function LevelPicker({ value, onChange }: { value: Level; onChange: (l: Level) => void }) {
  return (
    <div className="flex gap-1.5">
      {LEVELS.map((l) => (
        <button key={l} onClick={() => onChange(l)} className={`chip px-3 py-1 font-mono text-[11px] ${value === l ? "bg-primary/15 text-primary ring-1 ring-primary/40" : ""}`}>
          {l}
        </button>
      ))}
    </div>
  );
}
