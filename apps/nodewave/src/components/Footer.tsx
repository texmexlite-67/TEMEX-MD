import { COMMUNITY } from '../data';

export function Footer() {
  return (
    <footer className="border-t border-[var(--line)]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-8">
        <p className="font-[family-name:var(--font-mono)] text-[11px] text-[var(--faint)]">
          {COMMUNITY.name} · {COMMUNITY.botName} · est. {COMMUNITY.founded}
        </p>
        <div className="flex items-center gap-4 font-[family-name:var(--font-mono)] text-[11px] text-[var(--faint)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-[rgb(var(--accent))]" />
            all systems nominal
          </span>
          <a href="#top" className="transition-colors hover:text-[var(--ink)]">back to top ↑</a>
        </div>
      </div>
    </footer>
  );
}
