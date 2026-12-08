import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from '../lib/store';
import { COMMANDS, CATEGORIES } from '../data';
import { SectionHead } from './ui';
import type { CommandCategory } from '../types';

type Filter = 'All' | CommandCategory;

export function Commands() {
  const { theme, toast } = useStore();
  const [filter, setFilter] = useState<Filter>('All');
  const [q, setQ] = useState('');

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return COMMANDS.filter((c) => {
      if (filter !== 'All' && c.category !== filter) return false;
      if (!needle) return true;
      return c.cmd.toLowerCase().includes(needle) || c.desc.toLowerCase().includes(needle);
    });
  }, [filter, q]);

  const copy = async (cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      toast(`${cmd} copied`);
    } catch {
      toast('clipboard blocked by the browser', 'err');
    }
  };

  return (
    <section id="commands" className="mx-auto max-w-6xl px-5 py-20">
      <SectionHead
        eyebrow="The catalog"
        title="Every command, documented"
        sub="Filter by category or search. Click any row to copy the exact syntax."
        right={
          <span className="chip font-[family-name:var(--font-mono)]">
            {list.length} of {COMMANDS.length}
          </span>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        {(['All', ...CATEGORIES] as Filter[]).map((c) => (
          <button
            key={c}
            onClick={() => setFilter(c)}
            className={`rounded-full border px-3 py-1 font-[family-name:var(--font-mono)] text-[11px] transition-colors ${
              filter === c
                ? 'border-[rgb(var(--accent)/0.6)] bg-[rgb(var(--accent)/0.14)] text-[rgb(var(--accent))]'
                : 'border-[var(--line)] text-[var(--muted)] hover:border-[var(--line-2)] hover:text-[var(--ink)]'
            }`}
          >
            {c}
          </button>
        ))}
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="search commands…"
          className="input ml-auto max-w-[220px] py-1.5 text-[12px]"
        />
      </div>

      <div className="card overflow-hidden">
        <AnimatePresence initial={false}>
          {list.map((c, i) => (
            <motion.button
              key={c.cmd}
              layout
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: theme.motion ? 0.18 : 0 }}
              onClick={() => copy(c.cmd)}
              className={`group flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[var(--surface-2)] ${
                i > 0 ? 'border-t border-[var(--line)]' : ''
              }`}
            >
              <code className="w-[110px] shrink-0 font-[family-name:var(--font-mono)] text-[12.5px] text-[rgb(var(--accent))]">
                {c.cmd}
              </code>
              <span className="min-w-0 flex-1 truncate text-[12.5px] text-[var(--muted)]">{c.desc}</span>
              <span className="hidden font-[family-name:var(--font-mono)] text-[10px] text-[var(--faint)] sm:block">
                {c.category}
              </span>
              <span className="w-8 shrink-0 text-right font-[family-name:var(--font-mono)] text-[10px] text-[var(--faint)] opacity-0 transition-opacity group-hover:opacity-100">
                copy
              </span>
            </motion.button>
          ))}
        </AnimatePresence>

        {list.length === 0 && (
          <p className="px-4 py-10 text-center font-[family-name:var(--font-mono)] text-[12px] text-[var(--faint)]">
            nothing matches “{q}”
          </p>
        )}
      </div>
    </section>
  );
}
