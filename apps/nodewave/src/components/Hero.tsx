import { motion } from 'framer-motion';
import { useStore } from '../lib/store';
import { COMMUNITY, MEMBERS, PROD_COMMANDS } from '../data';
import { Eyebrow } from './ui';

const online = MEMBERS.filter((m) => m.status === 'online').length;


export function Hero() {
  const { theme, setPaletteOpen } = useStore();
  const dur = theme.motion ? 0.6 : 0;

  return (
    <section id="top" className="relative overflow-hidden pt-[68px]">
      <div className="bg-grid pointer-events-none absolute inset-0" />
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] opacity-70"
        style={{
          background:
            'radial-gradient(60% 100% at 50% 0%, rgb(var(--accent) / 0.13), transparent 70%)',
        }}
      />

      <div className="relative mx-auto max-w-6xl px-5 pb-16 pt-16 sm:pb-24 sm:pt-24">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: dur, ease: [0.22, 1, 0.36, 1] }}
        >
          <Eyebrow>
            {COMMUNITY.location} · est. {COMMUNITY.founded}
          </Eyebrow>

          <h1 className="mt-4 max-w-3xl font-[family-name:var(--font-display)] text-[clamp(2.4rem,7vw,4.9rem)] font-semibold leading-[0.98] tracking-[-0.03em]">
            {COMMUNITY.tagline.split(' ').slice(0, -2).join(' ')}{' '}
            <span className="text-[rgb(var(--accent))]">
              {COMMUNITY.tagline.split(' ').slice(-2).join(' ')}
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-[var(--muted)]">
            {COMMUNITY.description}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: dur, delay: theme.motion ? 0.12 : 0, ease: [0.22, 1, 0.36, 1] }}
          className="mt-8 flex flex-wrap items-center gap-3"
        >
          <a href="#roster" className="btn btn-accent">
            Meet the roster
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
          <button onClick={() => setPaletteOpen(true)} className="btn btn-ghost">
            Browse commands
            <kbd className="rounded border border-[var(--line)] px-1 font-[family-name:var(--font-mono)] text-[10px]">
              ⌘K
            </kbd>
          </button>
          <span className="chip">
            <span className="size-1.5 rounded-full bg-[rgb(var(--accent))]" />
            {online} online now
          </span>
        </motion.div>

        <motion.dl
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: dur, delay: theme.motion ? 0.25 : 0 }}
          className="mt-14 grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius)] border border-[var(--line)] bg-[var(--line)] sm:grid-cols-4"
        >
          {[
            { k: 'Members', v: String(MEMBERS.length), hint: 'across five cities' },
            { k: 'Commands', v: String(PROD_COMMANDS), hint: 'in production' },
            { k: 'Bot', v: COMMUNITY.botName, hint: 'in production' },
            { k: 'Prefix', v: COMMUNITY.prefix, hint: 'single char' },
          ].map((s) => (
            <div key={s.k} className="bg-[var(--surface)] px-5 py-4">
              <dt className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.16em] text-[var(--faint)]">
                {s.k}
              </dt>
              <dd className="mt-1 font-[family-name:var(--font-display)] text-xl font-semibold tabular-nums">
                {s.v}
              </dd>
              <p className="mt-0.5 text-[11px] text-[var(--faint)]">{s.hint}</p>
            </div>
          ))}
        </motion.dl>
      </div>
    </section>
  );
}
