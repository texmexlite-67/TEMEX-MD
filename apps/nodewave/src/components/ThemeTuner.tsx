import { AnimatePresence, motion } from 'framer-motion';
import UseAnimations from 'react-useanimations';
import sunAnim from 'react-useanimations/lib/sun';
import { useStore, MAX_GLOW } from '../lib/store';
import { ACCENTS } from '../data';
import type { AccentKey, ThemeState } from '../types';

function Seg<T extends string>({
  value, options, onChange, label,
}: { value: T; options: { v: T; l: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div>
      <p className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.16em] text-[var(--faint)]">{label}</p>
      <div className="mt-1.5 flex gap-1 rounded-[calc(var(--radius)-8px)] border border-[var(--line)] bg-[var(--bg-2)] p-0.5">
        {options.map((o) => (
          <button
            key={o.v}
            onClick={() => onChange(o.v)}
            className={`flex-1 rounded-[calc(var(--radius)-10px)] px-2 py-1 text-[11.5px] transition-colors ${
              value === o.v ? 'bg-[rgb(var(--accent)/0.16)] text-[rgb(var(--accent))]' : 'text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            {o.l}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ThemeTuner() {
  const { tunerOpen, setTunerOpen, theme, setTheme, resetTheme, toast } = useStore();
  const dur = theme.motion ? 0.2 : 0;

  return (
    <AnimatePresence>
      {tunerOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: dur }}
            onClick={() => setTunerOpen(false)}
            className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]"
          />
          <motion.aside
            initial={{ x: 340 }} animate={{ x: 0 }} exit={{ x: 340 }}
            transition={{ duration: dur, ease: [0.22, 1, 0.36, 1] }}
            className="fixed right-0 top-0 z-[55] flex h-full w-[320px] flex-col border-l border-[var(--line)] bg-[var(--surface)]"
          >
            <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
              <div>
                <h3 className="font-[family-name:var(--font-display)] text-[15px] font-semibold">Theme</h3>
                <p className="font-[family-name:var(--font-mono)] text-[10px] text-[var(--faint)]">saved to this browser</p>
              </div>
              <button
                onClick={() => setTunerOpen(false)}
                className="grid size-7 place-items-center rounded-full border border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)]"
                aria-label="Close"
              >
                <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
              <div>
                <div className="flex items-center justify-between">
                  <p className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.16em] text-[var(--faint)]">
                    Mode
                  </p>
                  <button
                    onClick={() => setTheme({ mode: theme.mode === 'dark' ? 'light' : 'dark' })}
                    title={theme.mode === 'dark' ? 'Switch to light' : 'Switch to dark'}
                    aria-label={theme.mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                    className="-my-1 -mr-1 rounded-full p-1 transition-colors hover:bg-[var(--surface-2)]"
                  >
                    <UseAnimations
                      animation={sunAnim}
                      interaction="loop"
                      size={26}
                      strokeColor="currentColor"
                      speed={theme.mode === 'light' ? 1 : 0.6}
                      className="text-[rgb(var(--accent))]"
                    />
                  </button>
                </div>
                <div className="mt-1.5 flex gap-1 rounded-[calc(var(--radius)-8px)] border border-[var(--line)] bg-[var(--bg-2)] p-0.5">
                  {[{ v: 'dark' as const, l: 'Dark' }, { v: 'light' as const, l: 'Light' }].map((o) => (
                    <button
                      key={o.v}
                      onClick={() => setTheme({ mode: o.v })}
                      className={`flex-1 rounded-[calc(var(--radius)-10px)] px-2 py-1 text-[11.5px] transition-colors ${
                        theme.mode === o.v
                          ? 'bg-[rgb(var(--accent)/0.16)] text-[rgb(var(--accent))]'
                          : 'text-[var(--muted)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {o.l}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.16em] text-[var(--faint)]">Accent</p>
                <div className="mt-2 grid grid-cols-3 gap-1.5">
                  {(Object.keys(ACCENTS) as AccentKey[]).map((k) => {
                    const a = ACCENTS[k];
                    const on = theme.accent === k;
                    return (
                      <button
                        key={k}
                        onClick={() => setTheme({ accent: k })}
                        className={`flex items-center gap-1.5 rounded-[calc(var(--radius)-8px)] border px-2 py-1.5 text-[11px] transition-colors ${
                          on ? 'border-[rgb(var(--accent)/0.6)] bg-[rgb(var(--accent)/0.1)] text-[var(--ink)]' : 'border-[var(--line)] text-[var(--muted)]'
                        }`}
                      >
                        <span
                          className="size-3 shrink-0 rounded-full"
                          style={{ background: `rgb(${a.accent})`, boxShadow: on ? `0 0 8px rgb(${a.accent} / .7)` : 'none' }}
                        />
                        {a.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <Seg
                label="Radius"
                value={theme.radius}
                options={[{ v: 'sharp' as const, l: 'Sharp' }, { v: 'soft' as const, l: 'Soft' }, { v: 'pill' as const, l: 'Pill' }]}
                onChange={(v) => setTheme({ radius: v as ThemeState['radius'] })}
              />

              <Seg
                label="Density"
                value={theme.density}
                options={[{ v: 'compact' as const, l: 'Compact' }, { v: 'cozy' as const, l: 'Cozy' }]}
                onChange={(v) => setTheme({ density: v as ThemeState['density'] })}
              />

              <div>
                <div className="flex items-baseline justify-between">
                  <p className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.16em] text-[var(--faint)]">Glow</p>
                  <span className="font-[family-name:var(--font-mono)] text-[10px] text-[var(--muted)]">{theme.glow.toFixed(1)}×</span>
                </div>
                <input
                  type="range" min={0} max={MAX_GLOW} step={0.1}
                  value={theme.glow}
                  onChange={(e) => setTheme({ glow: Number(e.target.value) })}
                  className="mt-2 w-full accent-[rgb(var(--accent))]"
                />
              </div>

              <label className="flex items-center justify-between">
                <span className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.16em] text-[var(--faint)]">Motion</span>
                <button
                  onClick={() => setTheme({ motion: !theme.motion })}
                  className={`relative h-5 w-9 rounded-full transition-colors ${theme.motion ? 'bg-[rgb(var(--accent))]' : 'bg-[var(--line-2)]'}`}
                  role="switch"
                  aria-checked={theme.motion}
                >
                  <span className={`absolute top-0.5 size-4 rounded-full bg-[var(--bg)] transition-transform ${theme.motion ? 'translate-x-[18px]' : 'translate-x-0.5'}`} />
                </button>
              </label>
            </div>

            <div className="flex gap-2 border-t border-[var(--line)] px-4 py-3">
              <button onClick={resetTheme} className="btn btn-ghost flex-1 py-1.5 text-[12px]">Reset</button>
              <button
                onClick={() => { setTunerOpen(false); toast('theme saved'); }}
                className="btn btn-accent flex-1 py-1.5 text-[12px]"
              >
                Done
              </button>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
