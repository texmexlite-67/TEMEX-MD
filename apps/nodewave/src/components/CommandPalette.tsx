import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../lib/store';
import { COMMANDS } from '../data';

export function CommandPalette() {
  const { paletteOpen, setPaletteOpen, toast, theme, roster, openMember } = useStore();
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => {
    const n = q.trim().toLowerCase().replace(/^\./, '');
    const cmds = COMMANDS.filter((c) => !n || c.cmd.slice(1).includes(n) || c.desc.toLowerCase().includes(n))
      .slice(0, 7)
      .map((c) => ({ kind: 'cmd' as const, key: c.cmd, label: c.cmd, sub: c.desc, data: c }));
    const ppl = roster.filter((m) => !n || m.name.toLowerCase().includes(n) || m.handle.includes(n))
      .slice(0, 3)
      .map((m) => ({ kind: 'member' as const, key: m.id, label: m.name, sub: m.title, data: m }));
    return [...cmds, ...ppl];
  }, [q, roster]);

  useEffect(() => setI(0), [q]);
  useEffect(() => {
    if (paletteOpen) {
      setQ('');
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [paletteOpen]);

  const choose = (r: (typeof results)[number]) => {
    setPaletteOpen(false);
    if (r.kind === 'cmd') {
      navigator.clipboard.writeText(r.label).then(
        () => toast(`${r.label} copied`),
        () => toast('clipboard blocked', 'err')
      );
    } else {
      openMember(r.data as never);
      document.getElementById('roster')?.scrollIntoView({ behavior: theme.motion ? 'smooth' : 'auto' });
    }
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setI((v) => Math.min(v + 1, results.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setI((v) => Math.max(v - 1, 0)); }
    if (e.key === 'Enter' && results[i]) { e.preventDefault(); choose(results[i]); }
  };

  const dur = theme.motion ? 0.16 : 0;

  return (
    <AnimatePresence>
      {paletteOpen && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: dur }}
          onClick={() => setPaletteOpen(false)}
          className="fixed inset-0 z-[60] flex items-start justify-center bg-black/60 p-4 pt-[14vh] backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }}
            transition={{ duration: dur, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="card w-full max-w-lg overflow-hidden p-0 shadow-2xl"
          >
            <div className="flex items-center gap-2 border-b border-[var(--line)] px-3.5 py-2.5">
              <svg viewBox="0 0 24 24" className="size-4 text-[var(--faint)]" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" strokeLinecap="round" />
              </svg>
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={onKey}
                placeholder="Search commands or people…"
                className="flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-[var(--faint)]"
              />
              <kbd className="rounded border border-[var(--line)] px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-[10px] text-[var(--faint)]">esc</kbd>
            </div>

            <div className="max-h-[320px] overflow-y-auto p-1.5">
              {results.map((r, idx) => (
                <button
                  key={r.kind + r.key}
                  onMouseEnter={() => setI(idx)}
                  onClick={() => choose(r)}
                  className={`flex w-full items-center gap-3 rounded-[calc(var(--radius)-8px)] px-2.5 py-2 text-left transition-colors ${
                    idx === i ? 'bg-[rgb(var(--accent)/0.12)]' : ''
                  }`}
                >
                  <span className={`font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.1em] ${
                    r.kind === 'cmd' ? 'text-[rgb(var(--accent))]' : 'text-[var(--faint)]'
                  }`}>
                    {r.kind === 'cmd' ? 'cmd' : 'ppl'}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-[family-name:var(--font-mono)] text-[12.5px]">{r.label}</span>
                    <span className="block truncate text-[11px] text-[var(--faint)]">{r.sub}</span>
                  </span>
                  {idx === i && <span className="font-[family-name:var(--font-mono)] text-[10px] text-[var(--faint)]">↵</span>}
                </button>
              ))}
              {results.length === 0 && (
                <p className="px-3 py-8 text-center font-[family-name:var(--font-mono)] text-[12px] text-[var(--faint)]">no matches</p>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
