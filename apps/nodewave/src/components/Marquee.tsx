import { MARQUEE_WORDS } from '../data';

export function Marquee() {
  const row = [...MARQUEE_WORDS, ...MARQUEE_WORDS];
  return (
    <div className="relative overflow-hidden border-y border-[var(--line)] bg-[var(--bg-2)] py-3.5">
      <div className="animate-marquee flex w-max items-center gap-8">
        {row.map((w, i) => (
          <span key={i} className="flex items-center gap-8">
            <span className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.28em] text-[var(--faint)]">
              {w}
            </span>
            <span className="size-1 rounded-full bg-[rgb(var(--accent)/0.5)]" />
          </span>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-[var(--bg-2)] to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-[var(--bg-2)] to-transparent" />
    </div>
  );
}
