import { useEffect, useState } from 'react';
import { useStore } from '../lib/store';
import { COMMUNITY } from '../data';

const LINKS = [
  { id: 'roster', label: 'Roster' },
  { id: 'fleet', label: 'Fleet' },
  { id: 'commands', label: 'Commands' },
  { id: 'console', label: 'Console' },
  { id: 'channels', label: 'Channels' },
  { id: 'join', label: 'Join' },
];

export function Navbar() {
  const { setPaletteOpen, setTunerOpen, theme } = useStore();
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const go = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: theme.motion ? 'smooth' : 'auto' });
    setOpen(false);
  };

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-colors duration-300 ${
        solid ? 'border-b border-[var(--line)] bg-[color-mix(in_oklab,var(--bg)_86%,transparent)] backdrop-blur-xl' : ''
      }`}
    >
      <nav className="mx-auto flex h-[68px] max-w-6xl items-center gap-3 px-5">
        <a href="#top" className="group flex items-center gap-2.5" onClick={(e) => { e.preventDefault(); go('top'); }}>
          <span className="grid size-8 place-items-center rounded-[10px] border border-[rgb(var(--accent)/0.4)] bg-[rgb(var(--accent)/0.1)]">
            <svg viewBox="0 0 24 24" className="size-4 stroke-[rgb(var(--accent))]" fill="none" strokeWidth="1.9">
              <path d="M4 7h16M4 12h10M4 17h6" strokeLinecap="round" />
            </svg>
          </span>
          <span className="font-[family-name:var(--font-display)] text-[15px] font-semibold tracking-tight">
            {COMMUNITY.name}
          </span>
        </a>

        <ul className="ml-4 hidden items-center gap-1 md:flex">
          {LINKS.map((l) => (
            <li key={l.id}>
              <button
                onClick={() => go(l.id)}
                className="rounded-full px-3 py-1.5 text-[13px] text-[var(--muted)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
              >
                {l.label}
              </button>
            </li>
          ))}
        </ul>

        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={() => setPaletteOpen(true)}
            className="hidden items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface-2)] px-3 py-1.5 text-[12px] text-[var(--muted)] transition-colors hover:border-[rgb(var(--accent)/0.45)] hover:text-[var(--ink)] sm:flex"
          >
            <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" strokeLinecap="round" />
            </svg>
            Search
            <kbd className="rounded border border-[var(--line)] px-1 font-[family-name:var(--font-mono)] text-[10px]">
              ⌘K
            </kbd>
          </button>

          <button
            onClick={() => setTunerOpen(true)}
            title="Tune the theme (T)"
            className="grid size-9 place-items-center rounded-full border border-[var(--line)] text-[var(--muted)] transition-colors hover:border-[rgb(var(--accent)/0.45)] hover:text-[var(--ink)]"
          >
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.9">
              <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h9M17 18h3" strokeLinecap="round" />
              <circle cx="15" cy="6" r="2" />
              <circle cx="9" cy="12" r="2" />
              <circle cx="15" cy="18" r="2" />
            </svg>
          </button>

          <button onClick={() => go('join')} className="btn btn-accent hidden sm:inline-flex">
            Join the wave
          </button>

          <button
            onClick={() => setOpen((v) => !v)}
            className="grid size-9 place-items-center rounded-full border border-[var(--line)] md:hidden"
            aria-label="Menu"
          >
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </nav>

      {open && (
        <div className="border-t border-[var(--line)] bg-[var(--bg-2)] px-5 py-3 md:hidden">
          {LINKS.map((l) => (
            <button
              key={l.id}
              onClick={() => go(l.id)}
              className="block w-full py-2 text-left text-sm text-[var(--muted)]"
            >
              {l.label}
            </button>
          ))}
        </div>
      )}
    </header>
  );
}
