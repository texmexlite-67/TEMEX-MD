/**
 * TEXMEX-MD — GREETINGS (prefix-free)
 * ---------------------------------------------------------------------------
 * People say "hi" before they learn the prefix. This module answers those
 * openers with a short human reply and a one-tap shortcut sheet, so the very
 * first interaction already teaches how to use the bot.
 *
 * Design rules:
 *   1. Never hijack a command. Anything starting with a prefix is left alone.
 *   2. Never fire more than once per chat within the cooldown window.
 *   3. Never fire inside a group unless the bot was actually addressed
 *      (mentioned or quoted) — otherwise it would answer every "hi" in a
 *      busy group and look broken.
 *   4. The picker is a bonus. If WhatsApp drops the interactive payload the
 *      numbered text fallback still carries the same choices.
 */

import { sendSelectable } from '../lib/interactive.js';
import { getSettings, updateSettings } from '../lib/store.js';

// ─────────────────────────────────────────────────────────────────────────────
// WORDING
// ─────────────────────────────────────────────────────────────────────────────

/** Openers we answer. Kept deliberately narrow — no false positives. */
const OPENERS = new Set([
  'hi', 'hii', 'hiii', 'hey', 'heyy', 'hello', 'helo', 'hallo', 'hlo',
  'yo', 'sup', 'wassup', 'whatsup', 'habari', 'mambo', 'sasa', 'niaje',
  'poa', 'salam', 'salaam', 'hola', 'bonjour', 'ola'
]);

/** Trailing punctuation is stripped before matching. */
function normalise(text) {
  return String(text || '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isGreeting(text) {
  const raw = String(text || '').trim();
  // A prefixed command is never a greeting — ".hi" must reach the command
  // dispatcher, not this hook. Checked on the raw text, before punctuation
  // is stripped, otherwise ".hi" normalises to "hi" and double-fires.
  if (/^[.!#/$%&*+\-]/.test(raw)) return false;

  const t = normalise(raw);
  if (!t) return false;
  // single word only — "hi how do i make a sticker" should not match
  const words = t.split(' ');
  if (words.length > 2) return false;
  return words.some((w) => OPENERS.has(w));
}

/** A short, rotating-but-stable acknowledgement. */
function pickReply(text) {
  const t = normalise(text);
  if (['mambo', 'sasa', 'niaje', 'habari'].includes(t)) return 'Poa 👌 niaje?';
  if (t === 'poa') return 'Poa sana 😎';
  if (['hola', 'bonjour', 'ola', 'salam', 'salaam'].includes(t)) return 'Poa 👋 karibu!';
  return 'Poa 👋';
}

// ─────────────────────────────────────────────────────────────────────────────
// ONE-TAP SHORTCUTS
// ─────────────────────────────────────────────────────────────────────────────

const SHORTCUTS = [
  { id: 'go:menu', label: 'Menu', run: 'menu', hint: 'everything the bot can do' },
  { id: 'go:alive', label: 'Status', run: 'alive', hint: 'uptime, memory, mode' },
  { id: 'go:ping', label: 'Speed test', run: 'ping', hint: 'latency check' },
  { id: 'go:sticker', label: 'Sticker', run: 'sticker', hint: 'reply to a photo' },
  { id: 'go:ai', label: 'Ask AI', run: 'ai', hint: 'questions, code, ideas' },
  { id: 'go:help', label: 'Pick a command', run: 'categories', hint: 'browse by category' }
];

// ─────────────────────────────────────────────────────────────────────────────
// THROTTLE — one greeting per chat per window
// ─────────────────────────────────────────────────────────────────────────────

const GREET_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes
const greetCooldown = new Map();

function recentlyGreeted(chat) {
  const last = greetCooldown.get(chat) || 0;
  if (Date.now() - last < GREET_COOLDOWN_MS) return true;
  greetCooldown.set(chat, Date.now());
  // keep the map from growing without bound
  if (greetCooldown.size > 500) {
    const cutoff = Date.now() - GREET_COOLDOWN_MS;
    for (const [k, v] of greetCooldown) if (v < cutoff) greetCooldown.delete(k);
  }
  return false;
}

// ─────────────────────────────────────────────────────────────────────────────
// HANDLER HOOK
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns true when the message was consumed as a greeting.
 * Call this only for messages that did NOT resolve to a command.
 */
export async function handleGreeting({ sock, m, settings, prefix }) {
  if (!m?.text || m.fromMe) return false;
  if (!isGreeting(m.text)) return false;

  // Groups: only answer when the bot was actually addressed.
  if (m.isGroup) {
    const quotedBot =
      m.quoted?.sender &&
      (m.quoted.sender === m.botJid || (m.botLid && m.quoted.sender === m.botLid));
    const mentionedBot =
      m.mentionedJid?.includes(m.botJid) ||
      (Boolean(m.botLid) && m.mentionedJid?.includes(m.botLid));
    if (!quotedBot && !mentionedBot) return false;
  }

  if (recentlyGreeted(m.chat)) return false;

  const greet = pickReply(m.text);
  const body =
    `${greet}\n\n` +
    `I'm *${settings?.botName || 'TEXMEX-MD'}*. Tap below, or type *${prefix}menu* for the full list.`;

  try {
    await sendSelectable(
      sock,
      m.chat,
      {
        title: settings?.botName || 'TEXMEX-MD',
        body,
        footer: 'one tap to run',
        buttonText: 'Open',
        sections: [
          {
            title: 'Quick actions',
            rows: SHORTCUTS.map((s) => ({
              id: s.id,
              title: s.label,
              description: s.hint
            }))
          }
        ]
      },
      { quoted: m.raw, prefix }
    );
  } catch {
    // sendSelectable degrades to numbered text internally; a throw here means
    // the socket itself refused — fall back to a plain reply so the human is
    // never left with silence.
    await m.reply(body);
  }

  return true;
}

/** Resolve a tapped shortcut id back to a command name. */
export function shortcutToCommand(id) {
  const hit = SHORTCUTS.find((s) => s.id === id || id.endsWith(s.id));
  return hit?.run || null;
}

export const GREETING_SHORTCUTS = SHORTCUTS;
