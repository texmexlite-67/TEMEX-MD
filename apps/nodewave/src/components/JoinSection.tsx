import { useState } from 'react';
import { useStore } from '../lib/store';
import { COMMUNITY } from '../data';
import { Eyebrow } from './ui';

export function JoinSection() {
  const { toast } = useStore();
  const [copied, setCopied] = useState(false);
  const link = COMMUNITY.inviteUrl;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast('invite link copied');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      toast('clipboard blocked by the browser', 'err');
    }
  };

  return (
    <section id="join" className="mx-auto max-w-6xl px-5 py-20">
      <div
        className="card spot pad-lg relative overflow-hidden text-center"
        style={{ borderRadius: 'calc(var(--radius) + 6px)' }}
      >
        <div
          className="pointer-events-none absolute inset-x-0 -top-24 h-56 opacity-60"
          style={{ background: 'radial-gradient(50% 100% at 50% 100%, rgb(var(--accent) / 0.2), transparent 70%)' }}
        />
        <div className="relative">
          <Eyebrow>Open invite</Eyebrow>
          <h2 className="mx-auto mt-3 max-w-2xl font-[family-name:var(--font-display)] text-[clamp(1.7rem,4vw,3rem)] font-semibold leading-[1.05] tracking-tight">
            Build the next wave with us
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[var(--muted)]">
            We look for people who finish things — not people with opinions about how things should be finished.
          </p>

          <div className="mx-auto mt-7 flex max-w-md flex-col gap-2 sm:flex-row">
            <input readOnly value={link} className="input flex-1 font-[family-name:var(--font-mono)] text-[12px]" />
            <button onClick={copy} className="btn btn-accent shrink-0">
              {copied ? 'Copied ✓' : 'Copy invite'}
            </button>
          </div>

          <p className="mt-4 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.16em] text-[var(--faint)]">
            {COMMUNITY.location} · {COMMUNITY.botName} · prefix {COMMUNITY.prefix}
          </p>
        </div>
      </div>
    </section>
  );
}
