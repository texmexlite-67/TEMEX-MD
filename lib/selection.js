/**
 * TEXMEX-MD — NEXT-COMMAND SELECTION
 * ───────────────────────────────────────────────────────────────────────────
 * After a command runs, the bot prints a small tappable sheet of what to run
 * next, so the user selects instead of typing. Rows are addressed as
 * `cmd:<name>` and lib/handler.js dispatches a tap straight to the command.
 *
 * This is deliberately NOT attached to `.menu` — the menu is its own picker
 * (category → command), built in plugins/core.js.
 *
 * Every run appends a sheet, so a per-chat window keeps a fast tapper from
 * burying the chat. 4 seconds is long enough to stop bursts and short enough
 * that reading a result and tapping the next row never feels blocked.
 */

import { findCommand } from './plugins.js';
import { sendSelectable } from './interactive.js';
import { getSettings } from './store.js';

/** Already a picker, or is the menu itself. */
const EXCLUDE = new Set(['menu', 'categories', 'pick']);

/** Minimum gap between two selection sheets in the same chat. */
const RATE_MS = 4_000;

/** Where each category leads. Validated live, so a removed command drops out. */
const RELATED = {
  core: ['alive', 'ping', 'settings', 'owner'],
  download: ['ytmp3', 'ytmp4', 'tiktok', 'instagram'],
  group: ['antilink', 'kick', 'tag', 'gsettings'],
  mind: ['bible', 'motivate', 'quote'],
  voice: ['tts', 'voice', 'setvoice'],
  status: ['pushstatus', 'tostatusvideo', 'autostatuspush'],
  ai: ['ai', 'imagine', 'chatbot'],
  media: ['sticker', 'movie', 'vv'],
  tools: ['speedtest', 'hypertext', 'qr', 'math'],
  owner: ['setbotdp', 'addsudo', 'getsession'],
  settings: ['theme', 'menu', 'owner'],
  general: ['menu', 'ping', 'settings']
};

/** Per-command neighbours, used instead of the category default when present. */
const OVERRIDES = {
  ytmp3: ['ytmp4', 'tiktok', 'instagram'],
  ytmp4: ['ytmp3', 'instagram', 'tiktok'],
  owner: ['pair', 'website', 'menu'],
  pair: ['owner', 'menu', 'plugins'],
  settings: ['theme', 'menu', 'owner'],
  sticker: ['ytmp4', 'movie', 'vv'],
  ai: ['chatbot', 'imagine', 'menu'],
  approve: ['pending', 'unapprove', 'menu'],
  unapprove: ['approve', 'pending', 'menu'],
  pending: ['approve', 'unapprove', 'menu']
};

function rateStore() {
  if (!globalThis.__texmexSelection) globalThis.__texmexSelection = new Map();
  return globalThis.__texmexSelection;
}

function menuStateStore() {
  if (!globalThis.__texmexMenuState) globalThis.__texmexMenuState = new Map();
  return globalThis.__texmexMenuState;
}

/** The commands that sit next to `name`, already validated as loadable. */
export function neighboursOf(name, category) {
  const wanted = OVERRIDES[name] || RELATED[category] || RELATED.general;
  const seen = new Set();
  const out = [];
  for (const candidate of wanted) {
    if (candidate === name || seen.has(candidate)) continue;
    seen.add(candidate);
    if (findCommand(candidate)) out.push(candidate);
  }
  return out;
}

/**
 * Print the "what next?" sheet for the command that just ran.
 * Never throws — a missing sheet must not turn a successful command into an
 * error the user sees.
 *
 * @returns {Promise<'sent'|'skipped'|'rate-limited'|'failed'>}
 */
export async function sendNextSelection(sock, m, cmd, { prefix = '.', settings } = {}) {
  try {
    if (!sock || !m || !cmd?.name) return 'skipped';
    if (EXCLUDE.has(cmd.name) || cmd.fast) return 'skipped';

    const cfg = settings || getSettings();
    if (cfg.selectNext === false) return 'skipped';

    const related = neighboursOf(cmd.name, cmd.category);
    if (related.length < 2) return 'skipped';

    const store = rateStore();
    const last = store.get(m.chat) || 0;
    if (Date.now() - last < RATE_MS) return 'rate-limited';
    store.set(m.chat, Date.now());

    const items = related.slice(0, 5).map((name) => {
      const target = findCommand(name);
      return {
        id: `cmd:${name}`,
        label: `${prefix}${name}`,
        command: name,
        description: target?.desc || ''
      };
    });

    // Always remember the rows: `.pick` / `.select` must work whether this
    // sheet rendered natively or fell back to the numbered text list.
    menuStateStore().set(m.chat, { items, at: Date.now(), kind: 'command' });

    await sendSelectable(
      sock,
      m.chat,
      {
        title: `${cmd.name.toUpperCase()} // NEXT`,
        body: `Select what to run next — tap, no typing.`,
        footer: `${items.length} options · ${prefix}menu for everything`,
        buttonText: 'Select',
        sections: [
          {
            title: 'Next',
            rows: items.map((i) => ({
              id: i.id,
              title: i.label,
              description: i.description
            }))
          }
        ]
      },
      { quoted: m.raw, prefix }
    );

    return 'sent';
  } catch {
    return 'failed';
  }
}
