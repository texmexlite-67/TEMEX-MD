import { useStore } from '../lib/store';
import { Spot, SectionHead } from './ui';

const STATUS: Record<string, { cls: string; label: string }> = {
  online: { cls: 'border-[rgb(var(--accent)/0.45)] bg-[rgb(var(--accent)/0.12)] text-[rgb(var(--accent))]', label: 'Online' },
  degraded: { cls: 'border-amber-400/45 bg-amber-400/10 text-amber-300', label: 'Degraded' },
  maintenance: { cls: 'border-violet-400/45 bg-violet-400/10 text-violet-300', label: 'Maintenance' },
  offline: { cls: 'border-[var(--line-2)] bg-[var(--surface-2)] text-[var(--faint)]', label: 'Offline' },
};

function uptime(s: number) {
  const h = Math.floor(s / 3600);
  const d = Math.floor(h / 24);
  return d > 0 ? `${d}d ${h % 24}h` : `${h}h`;
}

export function Fleet() {
  const { roster } = useStore();
  const bots = roster.filter((m) => m.bot);

  const SERVICES = [
    { name: 'Web Pairing Hub', detail: 'health server · responding', ok: true },
    { name: 'Baileys Multi-Device', detail: 'WA 2.3000 · linked', ok: true },
    { name: 'Plugin Loader', detail: '17 modules · 189 handlers', ok: true },
    { name: 'JSON Database Store', detail: '243 msgs · 31 cmds persisted', ok: true },
    { name: 'Keep-Alive Self-Pinger', detail: 'anti-sleep · every 10 min', ok: true },
    { name: 'Public Tunnel', detail: 'not configured', ok: false },
  ];

  return (
    <section id="fleet" className="border-y border-[var(--line)] bg-[var(--bg-2)]">
      <div className="mx-auto max-w-6xl px-5 py-20">
        <SectionHead
          eyebrow="The fleet"
          title="Bots in production"
          sub="Every deployment we run, with the services underneath each one."
        />

        <div className="grid gap-4 lg:grid-cols-2">
          {bots.map((m) => {
            const b = m.bot!;
            const s = STATUS[b.status] ?? STATUS.offline;
            return (
              <Spot key={m.id} className="card pad">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="size-2 rounded-full bg-[rgb(var(--accent))] shadow-[0_0_10px_rgb(var(--accent))]" />
                      <h3 className="font-[family-name:var(--font-display)] text-base font-semibold">{b.name}</h3>
                    </div>
                    <p className="mt-0.5 font-[family-name:var(--font-mono)] text-[11px] text-[var(--faint)]">
                      {b.lib} · prefix {b.prefix}
                    </p>
                  </div>
                  <span className={`rounded-full border px-2 py-[2px] font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.12em] ${s.cls}`}>
                    {s.label}
                  </span>
                </div>

                <dl className="mt-4 grid grid-cols-4 gap-2 border-t border-[var(--line)] pt-3">
                  {[
                    ['uptime', uptime(b.uptime)],
                    ['groups', String(b.groups)],
                    ['commands', String(b.commands)],
                    ['owner', m.name],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt className="font-[family-name:var(--font-mono)] text-[9px] uppercase tracking-[0.14em] text-[var(--faint)]">
                        {k}
                      </dt>
                      <dd className="truncate font-[family-name:var(--font-display)] text-[13px] font-semibold tabular-nums">
                        {v}
                      </dd>
                    </div>
                  ))}
                </dl>
              </Spot>
            );
          })}
        </div>

        <div className="card pad-lg mt-4">
          <h3 className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.2em] text-[var(--faint)]">
            Core services
          </h3>
          <ul className="mt-3 divide-y divide-[var(--line)]">
            {SERVICES.map((s) => (
              <li key={s.name} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-[13px]">{s.name}</p>
                  <p className="truncate font-[family-name:var(--font-mono)] text-[10px] text-[var(--faint)]">{s.detail}</p>
                </div>
                <span className={`shrink-0 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.14em] ${
                  s.ok ? 'text-[rgb(var(--accent))]' : 'text-[var(--faint)]'
                }`}>
                  {s.ok ? '● online' : '○ off'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
