import { useEffect, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { SectionHead } from './ui';
import { COMMANDS, COMMUNITY } from '../data';

type Line = { t: string; kind: 'in' | 'out' | 'err' | 'info'; text: string };

const BOOT: Line[] = [
  { t: '', kind: 'info', text: 'NODEWAVE console · type .help for the catalog' },
  { t: '', kind: 'info', text: `${COMMUNITY.botName}  prefix "${COMMUNITY.prefix}"  189 commands / 418 aliases` },
];

function now() {
  return new Date().toLocaleTimeString('en-GB', { hour12: false });
}

export function ConsoleSection() {
  const { toast, theme } = useStore();
  const [lines, setLines] = useState<Line[]>(BOOT);
  const [val, setVal] = useState('');
  const [busy, setBusy] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = boxRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);

  const run = (raw: string) => {
    const input = raw.trim();
    if (!input) return;
    const cmd = input.split(/\s+/)[0].toLowerCase();

    setLines((p) => [...p, { t: now(), kind: 'in', text: input }]);
    setVal('');
    setBusy(true);

    window.setTimeout(() => {
      const found = COMMANDS.find((c) => c.cmd === cmd || c.cmd === `${COMMUNITY.prefix}${cmd.replace(/^\./, '')}`);

      if (cmd === '.help' || cmd === 'help') {
        setLines((p) => [
          ...p,
          { t: now(), kind: 'out', text: `${COMMANDS.length} commands across 7 categories — open the catalog or press ⌘K` },
        ]);
      } else if (cmd === '.clear' || cmd === 'clear') {
        setLines([...BOOT]);
      } else if (!cmd.startsWith('.')) {
        setLines((p) => [
          ...p,
          { t: now(), kind: 'err', text: `command not recognised — commands start with "${COMMUNITY.prefix}" (try .help)` },
        ]);
      } else if (!found) {
        setLines((p) => [
          ...p,
          { t: now(), kind: 'err', text: `no such command "${cmd}" — try .menu or ⌘K to search` },
        ]);
      } else {
        setLines((p) => [
          ...p,
          { t: now(), kind: 'out', text: `✓ ${found.cmd} — ${found.desc}` },
          {
            t: now(),
            kind: 'info',
            text: `  usage: ${found.usage}  ·  author @${found.author}${found.cooldown ? `  ·  cd ${found.cooldown}` : ''}`,
          },
        ]);
      }
      setBusy(false);
    }, theme.motion ? 220 : 0);
  };

  return (
    <section id="console" className="border-y border-[var(--line)] bg-[var(--bg-2)]">
      <div className="mx-auto max-w-6xl px-5 py-20">
        <SectionHead
          eyebrow="Live console"
          title="Try the commands"
          sub="A sandbox shell — it resolves against the real catalog. Nothing is sent to WhatsApp."
          right={
            <button
              onClick={() => { setLines([...BOOT]); toast('console cleared'); }}
              className="btn btn-ghost"
            >
              Clear
            </button>
          }
        />

        <div className="card overflow-hidden p-0">
          <div className="flex items-center gap-2 border-b border-[var(--line)] bg-[var(--surface-2)] px-4 py-2.5">
            <span className="size-2.5 rounded-full bg-[#ff5f57]" />
            <span className="size-2.5 rounded-full bg-[#febc2e]" />
            <span className="size-2.5 rounded-full bg-[#28c840]" />
            <span className="ml-2 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.16em] text-[var(--faint)]">
              {COMMUNITY.botName.toLowerCase()} — session 1
            </span>
            <span className="ml-auto font-[family-name:var(--font-mono)] text-[10px] text-[var(--faint)]">
              {busy ? 'executing…' : 'ready'}
            </span>
          </div>

          <div
            ref={boxRef}
            className="h-[260px] overflow-y-auto bg-[var(--bg)] px-4 py-3 font-[family-name:var(--font-mono)] text-[12.5px] leading-[1.75]"
          >
            {lines.map((l, i) => (
              <div key={i} className="flex gap-2">
                {l.t && <span className="shrink-0 text-[var(--faint)]">{l.t}</span>}
                <span
                  className={
                    l.kind === 'in'
                      ? 'text-[var(--ink)]'
                      : l.kind === 'err'
                      ? 'text-rose-400'
                      : l.kind === 'out'
                      ? 'text-[rgb(var(--accent))]'
                      : 'text-[var(--muted)]'
                  }
                >
                  {l.kind === 'in' ? `▸ ${l.text}` : l.text}
                </span>
              </div>
            ))}
            {busy && <span className="caret text-[rgb(var(--accent))]">▌</span>}
          </div>

          <form
            onSubmit={(e) => { e.preventDefault(); run(val); }}
            className="flex items-center gap-2 border-t border-[var(--line)] bg-[var(--surface-2)] px-3 py-2"
          >
            <span className="font-[family-name:var(--font-mono)] text-[13px] text-[rgb(var(--accent))]">❯</span>
            <input
              value={val}
              onChange={(e) => setVal(e.target.value)}
              placeholder=".sticker   .ai hello   .help"
              spellCheck={false}
              autoComplete="off"
              className="flex-1 bg-transparent font-[family-name:var(--font-mono)] text-[13px] text-[var(--ink)] outline-none placeholder:text-[var(--faint)]"
            />
            <button type="submit" className="rounded-md border border-[var(--line)] px-2.5 py-1 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.12em] text-[var(--muted)] transition-colors hover:border-[rgb(var(--accent)/0.5)] hover:text-[var(--ink)]">
              run
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
