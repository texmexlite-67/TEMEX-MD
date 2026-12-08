import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../lib/store';
import { Presence, RoleChip, Stat } from './ui';

export function MemberModal() {
  const { activeMember, openMember, theme } = useStore();
  const m = activeMember;
  const dur = theme.motion ? 0.22 : 0;

  return (
    <AnimatePresence>
      {m && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: dur }}
          onClick={() => openMember(null)}
          className="fixed inset-0 z-50 grid place-items-center bg-black/65 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.985 }}
            transition={{ duration: dur, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="card w-full max-w-lg overflow-hidden p-0"
          >
            <div className="relative border-b border-[var(--line)] bg-[var(--surface-2)] p-5">
              <div
                className="pointer-events-none absolute inset-0 opacity-70"
                style={{ background: 'radial-gradient(80% 120% at 0% 0%, rgb(var(--accent) / 0.14), transparent 60%)' }}
              />
              <div className="relative flex items-start gap-4">
                <span className="grid size-14 shrink-0 place-items-center rounded-[calc(var(--radius)-4px)] border border-[rgb(var(--accent)/0.35)] bg-[rgb(var(--accent)/0.12)] font-[family-name:var(--font-display)] text-lg font-semibold text-[rgb(var(--accent))]">
                  {m.avatar}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-[family-name:var(--font-display)] text-xl font-semibold leading-tight">{m.name}</h3>
                    <RoleChip role={m.role} />
                  </div>
                  <p className="mt-0.5 text-[13px] text-[var(--muted)]">{m.title}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-3 font-[family-name:var(--font-mono)] text-[10px] text-[var(--faint)]">
                    <Presence status={m.status} />
                    <span>@{m.handle}</span>
                    <span>{m.timezone}</span>
                    <span>joined {m.joined}</span>
                  </div>
                </div>
                <button
                  onClick={() => openMember(null)}
                  className="grid size-7 shrink-0 place-items-center rounded-full border border-[var(--line)] text-[var(--muted)] transition-colors hover:text-[var(--ink)]"
                  aria-label="Close"
                >
                  <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="p-5">
              <p className="text-[13.5px] leading-relaxed text-[var(--muted)]">{m.bio}</p>
              {m.quote && (
                <blockquote className="mt-3 border-l-2 border-[rgb(var(--accent)/0.5)] pl-3 font-[family-name:var(--font-mono)] text-[12px] italic text-[var(--faint)]">
                  “{m.quote}”
                </blockquote>
              )}

              <dl className="mt-5 grid grid-cols-4 gap-2 border-y border-[var(--line)] py-3">
                <Stat label="cmds" value={String(m.stats.commands)} />
                <Stat label="commits" value={String(m.stats.commits)} />
                <Stat label="uptime" value={`${m.stats.uptime}%`} />
                <Stat label="groups" value={String(m.stats.groups)} />
              </dl>

              <div className="mt-4">
                <p className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.16em] text-[var(--faint)]">Skills</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {m.skills.map((s) => <span key={s} className="chip">{s}</span>)}
                </div>
              </div>

              {m.bot && (
                <div className="mt-4 rounded-[calc(var(--radius)-6px)] border border-[var(--line)] bg-[var(--bg-2)] p-3">
                  <p className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.16em] text-[var(--faint)]">Runs</p>
                  <p className="mt-1 text-[13px]">
                    <b className="font-semibold">{m.bot.name}</b>
                    <span className="text-[var(--muted)]"> · {m.bot.lib} · {m.bot.commands} commands</span>
                  </p>
                </div>
              )}

              <div className="mt-4 flex flex-wrap gap-2">
                {Object.entries(m.socials).map(([k, url]) => (
                  <a key={k} href={url || '#'} target="_blank" rel="noreferrer" className="btn btn-ghost py-1.5 text-[12px] capitalize">
                    {k}
                  </a>
                ))}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
