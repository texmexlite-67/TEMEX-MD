import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { COMMUNITY } from '../data';
import { Eyebrow } from './ui';

/**
 * Accepts anything that looks like a WhatsApp group invite and normalises it:
 *   https://chat.whatsapp.com/ABC123
 *   chat.whatsapp.com/ABC123
 *   ABC123                       → https://chat.whatsapp.com/ABC123
 */
function normaliseInvite(raw: string): { url: string; error?: string; empty?: boolean; kind?: 'channel' | 'group' } {
  const v = raw.trim();
  if (!v) return { url: '', empty: true };

  // bare invite code → assume a group invite (WhatsApp codes are ~22 chars)
  if (/^[A-Za-z0-9]{10,32}$/.test(v)) {
    return { url: `https://chat.whatsapp.com/${v}`, kind: 'group' };
  }

  const withScheme = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  let u: URL;
  try {
    u = new URL(withScheme);
  } catch {
    return { url: v, error: 'That does not look like a valid link.' };
  }

  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  const path = u.pathname.replace(/^\/+/, '').replace(/\/+$/, '');

  // WhatsApp Channels: whatsapp.com/channel/<id>
  if (host === 'whatsapp.com' || host === 'chat.whatsapp.com') {
    const chan = path.match(/^channel\/([A-Za-z0-9]{10,40})$/i);
    if (chan) return { url: `https://whatsapp.com/channel/${chan[1]}`, kind: 'channel' };
  }

  // Group invites: chat.whatsapp.com/<code>
  if (host === 'chat.whatsapp.com') {
    if (!/^[A-Za-z0-9]{10,32}$/.test(path)) {
      return { url: withScheme, error: 'The group invite code is missing or too short.' };
    }
    return { url: `https://chat.whatsapp.com/${path}`, kind: 'group' };
  }

  return {
    url: withScheme,
    error: 'Use a channel (whatsapp.com/channel/…) or a group invite (chat.whatsapp.com/…).'
  };
}

const INVITE_EMOJI = ['👍', '🔥', '❤️', '😂', '😮'];

/**
 * Reaction bar on the invite card. Reactions are stored against the first
 * channel when one exists, otherwise against a stable "invite" key so the
 * tally still persists server-side.
 */
function InviteReactions() {
  const { channels, reactions, react, toast } = useStore();
  const target = channels[0]?.id || null;
  const tally = target ? reactions[target] || {} : {};

  const fire = async (emoji: string) => {
    if (!target) {
      toast('add a channel first to collect reactions', 'err');
      return;
    }
    const r = await react(target, emoji);
    if (!r.ok) toast(r.error || 'could not react', 'err');
  };

  return (
    <div className="mt-5 flex flex-wrap items-center justify-center gap-1.5">
      {INVITE_EMOJI.map((e) => {
        const n = Number(tally[e]) || 0;
        return (
          <button
            key={e}
            onClick={() => fire(e)}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[12px] transition-all ${
              n > 0
                ? 'border-[rgb(var(--accent)/0.5)] bg-[rgb(var(--accent)/0.12)] text-[var(--ink)]'
                : 'border-[var(--line)] text-[var(--muted)] hover:border-[rgb(var(--accent)/0.4)] hover:text-[var(--ink)]'
            }`}
            title={`React with ${e}`}
          >
            <span>{e}</span>
            {n > 0 && <span className="font-[family-name:var(--font-mono)] text-[10px] tabular-nums">{n}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function JoinSection() {
  const { toast, inviteUrl, setInviteUrl, resetInviteUrl } = useStore();

  const [draft, setDraft] = useState(inviteUrl);
  const [editing, setEditing] = useState(
    () =>
      !(
        /^https?:\/\/(www\.)?whatsapp\.com\/channel\/[A-Za-z0-9]{10,40}/i.test(inviteUrl) ||
        /^https?:\/\/(www\.)?chat\.whatsapp\.com\/[A-Za-z0-9]{10,32}/i.test(inviteUrl)
      )
  );
  const [copied, setCopied] = useState(false);
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // keep the field in sync if the stored value changes elsewhere
  useEffect(() => {
    if (!editing) setDraft(inviteUrl);
  }, [inviteUrl, editing]);

  const parsed = useMemo(() => normaliseInvite(draft), [draft]);
  // An invite with no code after the domain is not a real invite — treat it as
  // unset so the section invites the user to type one instead of showing a
  // meaningless "https://chat.whatsapp.com/" as if it were saved.
  const isRealInvite = (v: string) => {
    const t = v.trim();
    return (
      /^https?:\/\/(www\.)?whatsapp\.com\/channel\/[A-Za-z0-9]{10,40}/i.test(t) ||
      /^https?:\/\/(www\.)?chat\.whatsapp\.com\/[A-Za-z0-9]{10,32}/i.test(t)
    );
  };
  const hasSaved = isRealInvite(inviteUrl);
  const isDirty = draft.trim() !== inviteUrl;

  const startEdit = () => {
    setEditing(true);
    setTouched(false);
    setDraft(inviteUrl);
    window.setTimeout(() => inputRef.current?.focus(), 40);
  };

  const save = async () => {
    if (!draft.trim()) {
      setTouched(true);
      toast('paste your invite link first', 'err');
      inputRef.current?.focus();
      return;
    }
    const res = normaliseInvite(draft);
    if (res.error) {
      toast(res.error, 'err');
      inputRef.current?.focus();
      return;
    }
    setSaving(true);
    const out = await setInviteUrl(res.url);
    setSaving(false);
    if (!out.ok) {
      toast(out.error || 'could not save', 'err');
      return;
    }
    setDraft(res.url);
    setEditing(false);
    toast('invite link saved');
  };

  const cancel = () => {
    setDraft(inviteUrl);
    setEditing(false);
  };

  const copy = async () => {
    if (!inviteUrl) {
      startEdit();
      return;
    }
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      toast('invite link copied');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      toast('clipboard blocked by the browser', 'err');
    }
  };

  const open = () => {
    if (!inviteUrl) return startEdit();
    window.open(inviteUrl, '_blank', 'noopener,noreferrer');
  };

  const clear = async () => {
    await resetInviteUrl();
    setDraft('');
    setTouched(false);
    setEditing(true);
    toast('invite link cleared');
    window.setTimeout(() => inputRef.current?.focus(), 40);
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

          {/* ── invite editor ── */}
          <div className="mx-auto mt-7 max-w-xl text-left">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="invite-input"
                className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.16em] text-[var(--faint)]"
              >
                Group invite link
              </label>
              {hasSaved && !editing && (
                <span className="inline-flex items-center gap-1.5 font-[family-name:var(--font-mono)] text-[10px] text-[rgb(var(--accent))]">
                  <span className="size-1.5 rounded-full bg-[rgb(var(--accent))]" />
                  saved
                </span>
              )}
            </div>

            {editing ? (
              <>
                <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                  <input
                    id="invite-input"
                    ref={inputRef}
                    value={draft}
                    onChange={(e) => { setDraft(e.target.value); setTouched(true); }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') save();
                      if (e.key === 'Escape') cancel();
                    }}
                    spellCheck={false}
                    autoComplete="off"
                    placeholder="https://chat.whatsapp.com/…  or just the code"
                    className={`input flex-1 font-[family-name:var(--font-mono)] text-[12px] ${
                      parsed.error && touched ? 'border-rose-500/60' : ''
                    }`}
                  />
                  <div className="flex shrink-0 gap-2">
                    <button
                      onClick={save}
                      disabled={saving}
                      className="btn btn-accent flex-1 sm:flex-none disabled:opacity-60"
                    >
                      {saving ? 'Saving…' : 'Save'}
                    </button>
                    <button onClick={cancel} className="btn btn-ghost">
                      Cancel
                    </button>
                  </div>
                </div>

                <p
                  className={`mt-1.5 min-h-[14px] font-[family-name:var(--font-mono)] text-[10px] ${
                    parsed.error && touched ? 'text-rose-400' : 'text-[var(--faint)]'
                  }`}
                >
                  {parsed.error && touched
                    ? parsed.error
                    : parsed.url && parsed.url !== draft.trim()
                    ? `will be saved as ${parsed.url}`
                    : 'Channel link, group invite, or just the group code'}
                </p>
              </>
            ) : (
              <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                <button
                  onClick={startEdit}
                  className="input flex flex-1 items-center gap-2 text-left transition-colors hover:border-[rgb(var(--accent)/0.45)]"
                  title="Click to type or change the invite link"
                >
                  <svg viewBox="0 0 24 24" className="size-3.5 shrink-0 text-[var(--faint)]" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1" strokeLinecap="round" />
                    <path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" strokeLinecap="round" />
                  </svg>
                  <span
                    className={`truncate font-[family-name:var(--font-mono)] text-[12px] ${
                      hasSaved ? 'text-[var(--ink)]' : 'text-[var(--faint)]'
                    }`}
                  >
                    {hasSaved ? inviteUrl : 'Click to add your channel or group invite link'}
                  </span>
                </button>

                <button onClick={copy} className="btn btn-accent shrink-0">
                  {copied ? 'Copied ✓' : hasSaved ? 'Copy' : 'Add link'}
                </button>
                <button onClick={open} className="btn btn-ghost shrink-0" title="Open in WhatsApp">
                  Open
                </button>
              </div>
            )}

            {hasSaved && !editing && (
              <div className="mt-2 flex items-center gap-3">
                <button
                  onClick={startEdit}
                  className="font-[family-name:var(--font-mono)] text-[10px] text-[var(--muted)] transition-colors hover:text-[var(--ink)]"
                >
                  edit
                </button>
                <span className="text-[var(--faint)]">·</span>
                <button
                  onClick={clear}
                  className="font-[family-name:var(--font-mono)] text-[10px] text-[var(--muted)] transition-colors hover:text-rose-400"
                >
                  clear
                </button>
              </div>
            )}

            {!hasSaved && !editing && (
              <p className="mt-2 font-[family-name:var(--font-mono)] text-[10px] text-[var(--faint)]">
                Saved on the server — everyone sees this link.
              </p>
            )}
          </div>

          {/* ── reaction bar — tap to show support for the invite ── */}
          <InviteReactions />

          <p className="mt-5 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.16em] text-[var(--faint)]">
            {COMMUNITY.location} · {COMMUNITY.botName} · prefix {COMMUNITY.prefix}
          </p>
        </div>
      </div>
    </section>
  );
}
