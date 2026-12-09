import { useState } from 'react';
import { useStore } from '../lib/store';
import { Eyebrow } from './ui';

const EMOJI = ['👍', '🔥', '❤️', '😂', '😮'];

/** Accepts a channel link in any common shape and returns the normalised form. */
function parseChannelUrl(raw: string): { url?: string; error?: string } {
  const v = raw.trim();
  if (!v) return { error: 'Paste a channel link.' };

  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
  } catch {
    return { error: 'That is not a valid URL.' };
  }

  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  const path = u.pathname.replace(/^\/+/, '').replace(/\/+$/, '');
  const m = host === 'whatsapp.com' || host === 'chat.whatsapp.com'
    ? path.match(/^channel\/([A-Za-z0-9]{10,40})$/i)
    : null;

  if (!m) return { error: 'Use a channel link: whatsapp.com/channel/<id>' };
  return { url: `https://whatsapp.com/channel/${m[1]}` };
}

export function Channels() {
  const { channels, reactions, canCreate, addChannel, removeChannel, react, toast } = useStore();

  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async () => {
    setErr(null);
    const parsed = parseChannelUrl(url);
    if (parsed.error) {
      setErr(parsed.error);
      return;
    }
    setBusy(true);
    const res = await addChannel(name.trim() || 'Nodewave channel', parsed.url!);
    setBusy(false);
    if (!res.ok) {
      setErr(res.error || 'could not add the channel');
      return;
    }
    setName('');
    setUrl('');
    setOpen(false);
    toast('channel added');
  };

  return (
    <section id="channels" className="border-y border-[var(--line)] bg-[var(--bg-2)]">
      <div className="mx-auto max-w-6xl px-5 py-20">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Eyebrow>Channels</Eyebrow>
            <h2 className="mt-2 font-[family-name:var(--font-display)] text-[clamp(1.6rem,3.4vw,2.6rem)] font-semibold leading-[1.1] tracking-tight">
              Where the wave broadcasts
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--muted)]">
              Follow a channel to get updates. Tap an emoji to show support.
            </p>
          </div>

          <button onClick={() => setOpen((v) => !v)} className="btn btn-ghost">
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 5v14M5 12h14" strokeLinecap="round" />
            </svg>
            New channel
          </button>
        </div>

        {/* ── create panel ── */}
        {open && (
          <div className="card pad mb-4">
            <div className="flex items-center justify-between">
              <h3 className="font-[family-name:var(--font-display)] text-[15px] font-semibold">Add a channel</h3>
              <button
                onClick={() => { setOpen(false); setErr(null); }}
                className="grid size-7 place-items-center rounded-full border border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)]"
                aria-label="Close"
              >
                <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <div className="mt-3 grid gap-2 sm:grid-cols-[200px_1fr_auto]">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Channel name"
                maxLength={60}
                className="input text-[13px]"
              />
              <input
                value={url}
                onChange={(e) => { setUrl(e.target.value); setErr(null); }}
                onKeyDown={(e) => { if (e.key === 'Enter') submit(); }}
                placeholder="https://whatsapp.com/channel/…"
                spellCheck={false}
                className={`input font-[family-name:var(--font-mono)] text-[12px] ${
                  err ? 'border-rose-500/60' : ''
                }`}
              />
              <button onClick={submit} disabled={busy} className="btn btn-accent disabled:opacity-60">
                {busy ? 'Adding…' : 'Add'}
              </button>
            </div>

            <p className={`mt-2 font-[family-name:var(--font-mono)] text-[10px] ${err ? 'text-rose-400' : 'text-[var(--faint)]'}`}>
              {err
                ? err
                : canCreate
                ? 'Creator access confirmed — your channel will be listed publicly.'
                : 'No DASHBOARD_KEY is set on the server, so creation is currently open to anyone.'}
            </p>
          </div>
        )}

        {/* ── list ── */}
        {channels.length === 0 ? (
          <div className="card pad text-center">
            <p className="font-[family-name:var(--font-mono)] text-[12px] text-[var(--faint)]">
              no channels yet — the primary invite above is the main one
            </p>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {channels.map((c) => {
              const tally = reactions[c.id] || {};
              return (
                <div key={c.id} className="card card-hover pad">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate font-[family-name:var(--font-display)] text-[15px] font-semibold">
                        {c.name}
                      </h3>
                      <p className="mt-0.5 truncate font-[family-name:var(--font-mono)] text-[10px] text-[var(--faint)]">
                        {c.url.replace(/^https:\/\//, '')}
                      </p>
                    </div>
                    <a
                      href={c.url}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-accent shrink-0 px-3 py-1.5 text-[12px]"
                    >
                      Join
                    </a>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[var(--line)] pt-3">
                    {EMOJI.map((e) => {
                      const n = Number(tally[e]) || 0;
                      return (
                        <button
                          key={e}
                          onClick={() => react(c.id, e)}
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 font-[family-name:var(--font-mono)] text-[11px] transition-colors ${
                            n > 0
                              ? 'border-[rgb(var(--accent)/0.45)] bg-[rgb(var(--accent)/0.1)] text-[var(--ink)]'
                              : 'border-[var(--line)] text-[var(--muted)] hover:border-[var(--line-2)] hover:text-[var(--ink)]'
                          }`}
                          title={`React ${e}`}
                        >
                          <span>{e}</span>
                          {n > 0 && <span className="tabular-nums">{n}</span>}
                        </button>
                      );
                    })}

                    <button
                      onClick={async () => {
                        const r = await removeChannel(c.id);
                        toast(r.ok ? 'channel removed' : r.error || 'could not remove', r.ok ? 'ok' : 'err');
                      }}
                      className="ml-auto font-[family-name:var(--font-mono)] text-[10px] text-[var(--faint)] transition-colors hover:text-rose-400"
                    >
                      remove
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
