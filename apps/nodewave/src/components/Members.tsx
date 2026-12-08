import { motion } from 'framer-motion';
import { useStore } from '../lib/store';
import { SectionHead, Spot, RoleChip, Presence } from './ui';

export function Members() {
  const { roster, openMember, theme, setFormOpen } = useStore();
  const featured = roster.filter((m) => m.featured);
  const rest = roster.filter((m) => !m.featured);

  return (
    <section id="roster" className="mx-auto max-w-6xl px-5 py-20">
      <SectionHead
        eyebrow="The roster"
        title="People who ship"
        sub="Everyone with a hand in the bot — core maintainers, media wranglers and the ones answering support at midnight."
        right={
          <button onClick={() => setFormOpen(true)} className="btn btn-ghost">
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 5v14M5 12h14" strokeLinecap="round" />
            </svg>
            Add yourself
          </button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[...featured, ...rest].map((m, i) => (
          <motion.button
            key={m.id}
            onClick={() => openMember(m)}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: theme.motion ? 0.45 : 0, delay: theme.motion ? (i % 3) * 0.06 : 0 }}
            className="text-left"
          >
            <Spot className="card card-hover pad h-full">
              <div className="flex items-start gap-3">
                <span
                  className="grid size-11 shrink-0 place-items-center rounded-[calc(var(--radius)-8px)] border border-[rgb(var(--accent)/0.3)] bg-[rgb(var(--accent)/0.1)] font-[family-name:var(--font-display)] text-[13px] font-semibold text-[rgb(var(--accent))]"
                >
                  {m.avatar}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="truncate font-[family-name:var(--font-display)] text-[15px] font-semibold">
                      {m.name}
                    </h3>
                    <Presence status={m.status} />
                  </div>
                  <p className="mt-0.5 truncate text-[12px] text-[var(--muted)]">{m.title}</p>
                </div>
              </div>

              <p className="mt-3 line-clamp-2 text-[13px] leading-relaxed text-[var(--muted)]">{m.bio}</p>

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <RoleChip role={m.role} />
                {m.skills.slice(0, 2).map((s) => (
                  <span key={s} className="chip">{s}</span>
                ))}
              </div>

              <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-[var(--line)] pt-3">
                {[
                  ['cmds', m.stats.commands],
                  ['commits', m.stats.commits],
                  ['groups', m.stats.groups],
                ].map(([k, v]) => (
                  <div key={String(k)}>
                    <dt className="font-[family-name:var(--font-mono)] text-[9px] uppercase tracking-[0.14em] text-[var(--faint)]">
                      {k}
                    </dt>
                    <dd className="font-[family-name:var(--font-display)] text-[13px] font-semibold tabular-nums">
                      {v}
                    </dd>
                  </div>
                ))}
              </dl>
            </Spot>
          </motion.button>
        ))}
      </div>
    </section>
  );
}
