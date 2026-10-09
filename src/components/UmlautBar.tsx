/** Special German letters. Number keys 1–5 type them anywhere you can type. */
export const SPECIAL = ["ä", "ö", "ü", "ß", "é"] as const;

/** Returns the special letter for a digit key (1–5), uppercased with Shift or when `upper`. */
export function specialFromKey(e: { key: string; code?: string; shiftKey?: boolean }, upper = false): string | null {
  const m = /^Digit([1-5])$/.exec(e.code ?? "") ?? /^([1-5])$/.exec(e.key);
  if (!m) return null;
  const ch = SPECIAL[Number(m[1]) - 1]!;
  if (ch === "ß") return upper ? "ß" : "ß";
  return upper || e.shiftKey ? ch.toUpperCase() : ch;
}

export function UmlautBar({ onInsert, upper = false, disabled }: { onInsert: (ch: string) => void; upper?: boolean; disabled?: boolean }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {SPECIAL.map((ch, i) => (
        <button
          type="button"
          key={ch}
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onInsert(upper && ch !== "ß" ? ch.toUpperCase() : ch)}
          className="chip relative px-3.5 font-mono"
          title={`Press ${i + 1}`}
        >
          {upper && ch !== "ß" ? ch.toUpperCase() : ch}
          <span className="absolute -right-0.5 -top-1 rounded-full bg-primary px-1 font-mono text-[8px] leading-tight text-primary-foreground">{i + 1}</span>
        </button>
      ))}
    </div>
  );
}
