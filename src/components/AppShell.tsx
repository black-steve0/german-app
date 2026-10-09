import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useDB } from "@/lib/store";

export function Backdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10">
      <div className="absolute -left-40 -top-48 size-[640px] rounded-full bg-sky/30 blur-3xl" />
      <div className="absolute right-[-160px] top-24 size-[560px] rounded-full bg-primary/20 blur-3xl" />
      <div className="absolute bottom-[-180px] left-1/3 size-[520px] rounded-full bg-sea/15 blur-3xl" />
    </div>
  );
}

const nav = [
  { to: "/", label: "Home" },
  { to: "/path", label: "Path" },
  { to: "/practice", label: "Practice" },
  { to: "/games", label: "Games" },
  { to: "/review", label: "Review" },
  { to: "/bank", label: "Wordbank" },
] as const;

export function AppHeader() {
  const db = useDB();
  return (
    <header className="glass flex items-center justify-between rounded-2xl px-5 py-3 animate-[rise_500ms_both]">
      <Link to="/" className="flex items-center gap-3">
        <div className="grid size-8 place-items-center rounded-[10px] bg-primary font-display text-[15px] font-semibold text-primary-foreground">Sp</div>
        <div className="leading-none">
          <div className="font-display text-[17px] font-semibold">Sprachweg</div>
          <div className="mt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-primary/70">Deutsch · lokal gespeichert</div>
        </div>
      </Link>
      <nav className="hidden items-center gap-7 text-[13px] font-medium text-foreground/70 md:flex">
        {nav.map((n) => (
          <Link key={n.to} to={n.to} activeOptions={{ exact: n.to === "/" }} className="hover:text-primary" activeProps={{ className: "text-foreground" }}>
            {n.label}
          </Link>
        ))}
      </nav>
      <div className="rounded-full border border-border bg-frost/50 px-3 py-1.5 font-mono text-[11px] text-foreground/60">
        Streak {db.streak.count} · {db.xp} XP
      </div>
    </header>
  );
}

export function MobileNav() {
  return (
    <nav className="glass fixed inset-x-3 bottom-3 z-20 flex justify-around rounded-2xl px-2 py-2 text-[12px] font-medium md:hidden">
      {nav.map((n) => (
        <Link key={n.to} to={n.to} activeOptions={{ exact: n.to === "/" }} className="rounded-lg px-2 py-1.5 text-foreground/60" activeProps={{ className: "text-primary bg-primary/10" }}>
          {n.label}
        </Link>
      ))}
    </nav>
  );
}

export function Page({ children }: { children: ReactNode }) {
  return <div className="relative mx-auto max-w-[1180px] px-4 pb-24 pt-7 sm:px-6 md:pb-12">{children}</div>;
}

export function Panel({ children, className = "", delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <div className={`glass animate-rise p-6 ${className}`} style={{ animationDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}
