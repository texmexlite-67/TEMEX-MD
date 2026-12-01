/**
 * TEXMEX-MD — CHAT THEME ENGINE
 * ---------------------------------------------------------------------------
 * Makes `.theme` actually change how the bot's replies look in chat.
 *
 * Scope is explicit and deliberate:
 *
 *   CHAT themes  → rendered per-chat (a group can have its own look) and
 *                  globally for "everyone"
 *   SELF theme   → only the bot owner sees it
 *
 * Resolution order for any given message:
 *   1. per-chat override   (set with `.theme <name> chat`)
 *   2. per-user override   (set with `.theme <name> self`)
 *   3. global default      (set with `.theme <name> all`)
 *   4. settings.theme      (legacy key from `.settings theme`)
 *   5. 'nothi'
 *
 * Everything degrades to plain text if the store is unavailable, so a broken
 * theme can never take the bot offline.
 */

import { getSettings, updateSettings } from './store.js';

// ── Palette ────────────────────────────────────────────────────────────────
// Named to match the web dashboard's six presets.
export const CHAT_THEMES = {
  nothi: {
    emoji: '🤍',
    label: 'Nothi Cream',
    desc: 'Editorial cream-on-ink, quiet and clean',
    border: '┏━━⟪ {ICON} {TITLE} ⟫━━┓',
    bodyPrefix: '┃ ',
    close: '┗━━⟪ {SIG} ⟫━━┛',
    head: (t) => `⟦ {ICON} ${t} ⟧`,
    bullet: '·',
    accentWord: (w) => `*${w}*`,
    on: true
  },

  cyber: {
    emoji: '⚡',
    label: 'Cyber Yellow',
    desc: 'The original loud sci-fi console look',
    border: '┏━━⟪ ⚡ {TITLE} ⟫━━┓',
    bodyPrefix: '┃ ',
    close: '┗━━⟪ {SIG} ⟫━━┛',
    head: (t) => `⟦ ⚡ ${t} ⟧`,
    bullet: '▸',
    accentWord: (w) => `*${w}*`,
    on: true
  },

  neon: {
    emoji: '🌸',
    label: 'Neon Synthwave',
    desc: 'Pink neon, soft glow, retro terminal',
    border: '╭─❰ 🌸 {TITLE} ❱─╮',
    bodyPrefix: '│ ',
    close: '╰─❰ {SIG} ❱─╯',
    head: (t) => `❰ 🌸 ${t} ❱`,
    bullet: '✦',
    accentWord: (w) => `*${w}*`,
    on: true
  },

  matrix: {
    emoji: '🟩',
    label: 'Matrix Terminal',
    desc: 'Green phosphor console, monospace feel',
    border: '╔══[ 🟩 {TITLE} ]══╗',
    bodyPrefix: '║ ',
    close: '╚══[ {SIG} ]══╝',
    head: (t) => `[ 🟩 ${t} ]`,
    bullet: '>',
    accentWord: (w) => `*${w}*`,
    on: true
  },

  sky: {
    emoji: '🩵',
    label: 'Sky Calm',
    desc: 'Cool blue, minimal, easy on the eyes',
    border: '┌── 🩵 {TITLE} ──┐',
    bodyPrefix: '│ ',
    close: '└── {SIG} ──┘',
    head: (t) => `🩵 ${t}`,
    bullet: '•',
    accentWord: (w) => `*${w}*`,
    on: true
  },

  ember: {
    emoji: '🔥',
    label: 'Ember Warm',
    desc: 'Warm amber, bold and punchy',
    border: '┏━🔥 {TITLE} ━┓',
    bodyPrefix: '┃ ',
    close: '┗━ {SIG} ━┛',
    head: (t) => `🔥 ${t}`,
    bullet: '◆',
    accentWord: (w) => `*${w}*`,
    on: true
  },

  plain: {
    emoji: '⬜',
    label: 'Plain',
    desc: 'No borders or boxes — just the text',
    border: '{TITLE}',
    bodyPrefix: '',
    close: '',
    head: (t) => t,
    bullet: '•',
    accentWord: (w) => `*${w}*`,
    on: false
  }
};

export const THEME_NAMES = Object.keys(CHAT_THEMES);

// ── Storage ────────────────────────────────────────────────────────────────
// Kept on globalThis so it survives module reloads and needs no DB migration.
function scopeStore() {
  if (!globalThis.__texmexThemes) {
    globalThis.__texmexThemes = {
      global: null, // "all"
      chats: new Map(), // jid -> name  ("chat"/group scope)
      users: new Map() // jid -> name  ("self" scope)
    };
  }
  return globalThis.__texmexThemes;
}

const isTheme = (n) => typeof n === 'string' && Object.hasOwn(CHAT_THEMES, n);

/**
 * Set a theme.
 * @param {'all'|'self'|'chat'} scope
 * @param {string} name
 * @param {{chat?:string, user?:string}} ids
 */
export function setTheme(scope, name, ids = {}) {
  if (!isTheme(name)) throw new Error(`Unknown theme "${name}". Try: ${THEME_NAMES.join(', ')}`);
  const st = scopeStore();

  if (scope === 'all') {
    st.global = name;
    try {
      updateSettings({ theme: name });
    } catch {}
  } else if (scope === 'self') {
    if (!ids.user) throw new Error('No user given for self scope');
    st.users.set(ids.user, name);
  } else if (scope === 'chat') {
    if (!ids.chat) throw new Error('No chat given for chat scope');
    st.chats.set(ids.chat, name);
  }
  return name;
}

/** Clear an override so the next layer down applies. */
export function clearTheme(scope, ids = {}) {
  const st = scopeStore();
  if (scope === 'all') st.global = null;
  else if (scope === 'self' && ids.user) st.users.delete(ids.user);
  else if (scope === 'chat' && ids.chat) st.chats.delete(ids.chat);
}

/**
 * Work out which theme applies to this message.
 */
export function resolveTheme({ chat, user } = {}) {
  const st = scopeStore();

  if (chat && st.chats.has(chat)) return { name: st.chats.get(chat), source: 'chat' };
  if (user && st.users.has(user)) return { name: st.users.get(user), source: 'self' };
  if (st.global) return { name: st.global, source: 'all' };

  let fallback = 'nothi';
  try {
    const s = getSettings();
    if (isTheme(s?.theme)) fallback = s.theme;
  } catch {}
  return { name: fallback, source: 'default' };
}

/** Describe current state for the dashboard / `.theme status`. */
export function themeState({ chat, user } = {}) {
  const st = scopeStore();
  const resolved = resolveTheme({ chat, user });
  return {
    global: st.global,
    chats: st.chats.size,
    users: st.users.size,
    resolved: resolved.name,
    source: resolved.source,
    thisChat: chat ? st.chats.get(chat) || null : null,
    thisUser: user ? st.users.get(user) || null : null
  };
}

// ── Rendering ──────────────────────────────────────────────────────────────
const sig = '⚡ ᴅᴇᴠᴇʟᴏᴘᴇᴅ ʙʏ 𝗧𝗘𝗫𝗠𝗘𝗫 ᴡɪᴛʜ ❤️';

/**
 * Render a themed card. Drop-in replacement for a bordered reply block.
 * @param {string} title
 * @param {string[]} lines
 * @param {{theme?:string, footer?:boolean, icon?:string}} opts
 */
export function themedCard(title, lines = [], opts = {}) {
  const name = isTheme(opts.theme) ? opts.theme : 'nothi';
  const t = CHAT_THEMES[name] || CHAT_THEMES.nothi;
  const icon = opts.icon || t.emoji;

  const filled = (str) =>
    String(str)
      .replace(/\{ICON\}/g, icon)
      .replace(/\{TITLE\}/g, String(title).toUpperCase())
      .replace(/\{SIG\}/g, sig);

  if (!t.on) {
    const body = lines.map((l) => (l ? l : '')).join('\n');
    return `${String(title).toUpperCase()}\n\n${body}\n\n${opts.footer === false ? '' : sig}`.trim();
  }

  const body = lines.map((l) => (l ? `${t.bodyPrefix}${l}` : t.bodyPrefix.trim())).join('\n');
  const head = filled(t.border);
  const tail = opts.footer === false ? '' : `\n${filled(t.close)}`;

  return `${head}\n${body}${tail}`;
}

/** Wrap an arbitrary message body in the active theme. */
export function themedBlock(text, opts = {}) {
  const name = isTheme(opts.theme) ? opts.theme : 'nothi';
  const t = CHAT_THEMES[name] || CHAT_THEMES.nothi;
  if (!t.on) return String(text);
  const body = String(text)
    .split('\n')
    .map((l) => (l ? `${t.bodyPrefix}${l}` : t.bodyPrefix.trim()))
    .join('\n');
  return `${t.bodyPrefix.trim()}\n${body}\n${t.bodyPrefix.trim()}`;
}

/**
 * Convenience: render using whatever theme is active for a chat/user.
 */
export function autoCard(title, lines, ctx = {}) {
  const { name } = resolveTheme({ chat: ctx.chat, user: ctx.user });
  return themedCard(title, lines, { ...ctx, theme: name });
}
