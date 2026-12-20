/**
 * TEXMEX-MD — INTERLINKED COMMAND MODULE
 * ───────────────────────────────────────────────────────────────────────────
 * Every command is a node in a graph instead of a dead end. After a command
 * runs, the bot offers the commands that sit next to it as a native WhatsApp
 * list — one tap to keep walking, no prefix to type.
 *
 * `.menu` is the only command excluded: it is the hub, and it carries its own
 * bottom link batch (OWNER · PAIR · MENU · WEBSITE · PLUGINS).
 *
 * Rows are addressed as `cmd:<name>` so lib/handler.js can dispatch a tap
 * straight to the command without going through the greeting shortcut table.
 *
 * Rate limiting matters here. Every run appends a sheet, so without a per-chat
 * window a fast tapper would bury the chat in menus. 12s per chat keeps the
 * chain walkable without turning it into spam.
 */

import { findCommand } from './plugins.js';
import { sendSelectable } from './interactive.js';
import { getSettings } from './store.js';

/** Commands that already end in their own sheet, or are the hub itself. */
const EXCLUDE = new Set(['menu', 'categories', 'pick']);

/** How long one chat waits before the next interlink sheet. */
const RATE_MS = 12_000;

/**
 * Where each category leads. Validated against the live registry at send time,
 * so a removed command silently drops out rather than producing a dead row.
 */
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
  general: ['menu', 'ping', 'settings']
};

/** Per-command neighbours, used instead of the category default when present. */
const OVERRIDES = {
  ytmp3: ['ytmp4', 'tiktok', 'instagram'],
  ytmp4: ['ytmp3', 'instagram', 'tiktok'],
  menu: ['owner', 'pair', 'website', 'plugins'],
  owner: ['pair', 'website', 'menu'],
  pair: ['owner', 'menu', 'plugins'],
  settings: ['theme', 'menu', 'owner'],
  sticker: ['ytmp4', 'movie', 'vv'],
  ai: ['chatbot', 'imagine', 'menu']
};

function rateStore() {
  if (!globalThis.__texmexInterlink) globalThis.__texmexInterlink = new Map();
  return globalThis.__texmexInterlink;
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
 * Offer the interlinked neighbours of the command that just ran.
 * Never throws — a missing sheet must not turn a successful command into an
 * error the user sees.
 *
 * @returns {Promise<'sent'|'skipped'|'rate-limited'|'failed'>}
 */
export async function sendInterlink(sock, m, cmd, { prefix = '.', settings } = {}) {
  try {
    if (!sock || !m || !cmd?.name) return 'skipped';
    if (EXCLUDE.has(cmd.name)) return 'skipped';

    const cfg = settings || getSettings();
    if (cfg.interlinked === false) return 'skipped';
    if (cmd.fast) return 'skipped';

    const related = neighboursOf(cmd.name, cmd.category);
    if (related.length < 2) return 'skipped';

    const store = rateStore();
    const last = store.get(m.chat) || 0;
    if (Date.now() - last < RATE_MS) return 'rate-limited';
    store.set(m.chat, Date.now());

    const rows = related.slice(0, 5).map((name) => {
      const target = findCommand(name);
      return {
        id: `cmd:${name}`,
        title: `${prefix}${name}`,
        description: target?.desc || ''
      };
    });

    await sendSelectable(
      sock,
      m.chat,
      {
        title: `${cmd.name.toUpperCase()} // LINKED`,
        body: `Continue from *${prefix}${cmd.name}* — tap a linked command.`,
        footer: `${rows.length} linked · ${prefix}menu for everything`,
        buttonText: 'Next',
        sections: [{ title: 'Linked commands', rows }]
      },
      { quoted: m.raw, prefix }
    );
    return 'sent';
  } catch {
    return 'failed';
  }
}
