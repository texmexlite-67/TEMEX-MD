import { sendSelectable, resolveSelection } from '../lib/interactive.js';
import { findCommand } from '../lib/plugins.js';
import { sciFiCard } from '../lib/style.js';

/**
 * SELECTABLE MENU
 * ───────────────────────────────────────────────────────────────────────────
 * `.menu` gains a tap-to-pick version. Instead of scrolling a wall of text and
 * retyping a command, the user gets WhatsApp's native list sheet: categories
 * on top, commands underneath, one tap to run.
 *
 * The plain `.menu` output still exists — this is an addition, not a
 * replacement, so nothing breaks if a client refuses native lists.
 */

export const CATEGORY_LABELS = {
  core: 'Core & Telemetry',
  download: 'Downloader',
  group: 'Group Control',
  mind: 'Mind & Spirit',
  voice: 'Voice & TTS',
  status: 'Status Push',
  media: 'Media',
  tools: 'Utilities',
  ai: 'AI',
  owner: 'Owner'
};

/** Short, human descriptions for the commands most worth surfacing. */
const BLURBS = {
  movie: 'Find a film, or where to watch it',
  spotify: 'Search music on Spotify catalogue',
  apple: 'Search Apple Music',
  shazam: 'Identify a song from a voice note',
  bundles: 'Data & airtime bundles',
  buy: 'Buy data or airtime',
  ping: 'Speed check',
  menu: 'This menu',
  tagall: 'Mention everyone',
  welcome: 'Toggle welcome messages',
  goodbye: 'Toggle goodbye messages',
  sticker: 'Make a sticker',
  ytmp4: 'Download a YouTube video',
  ytmp3: 'Download YouTube audio',
  bible: 'Look up scripture',
  motivate: 'Daily motivation',
  status4k: 'Post HD media to Status',
  mypictoai: 'Turn a selfie into a casual photo',
  theme: 'Change chat theme',
  hypertext: 'Animated HD text',
  skill: 'List AI skills'
};

function stateStore() {
  if (!globalThis.__texmexMenuState) globalThis.__texmexMenuState = new Map();
  return globalThis.__texmexMenuState;
}

export default [
  {
    name: 'pick',
    aliases: ['select', 'choose'],
    category: 'core',
    desc: 'Run the item you picked from a menu list.',

    async execute({ sock, m, args, prefix, settings, config, groupMeta, isAdmin, isBotAdmin, botRuntime }) {
      const st = stateStore().get(m.chat);
      if (!st?.items?.length) {
        await m.reply(
          `⚠️ Nothing to pick from. Open a list first with *${prefix}menu*`
        );
        return;
      }

      // Resolve the choice. The typed argument comes FIRST and is parsed on
      // its own: passing the whole ".pick 1" line to resolveSelection made
      // Number.parseInt return NaN, so every number fell through to the
      // endsWith() check, which never matches a bare "1". That is why
      // `.pick 1` always answered "Pick a number between 1 and N".
      const ids = st.items.map((i) => i.id);
      const typed = args.join(' ').trim();
      const chosen =
        (typed && ids[Number.parseInt(typed, 10) - 1]) ||
        (typed && st.items.find((i) => i.id.endsWith(typed))?.id) ||
        resolveSelection(m.message, ids);

      if (!chosen) {
        await m.reply(
          `⚠️ Pick a number between 1 and ${st.items.length}, or tap a row in the list.`
        );
        return;
      }

      const item = st.items.find((i) => i.id === chosen);
      if (!item) {
        await m.reply(`⚠️ That pick is no longer on the sheet. Open one with *${prefix}menu*`);
        return;
      }

      // Run it for real. `.pick` used to only tell you what to type, which made
      // the numbered fallback a dead end — now one reply actually dispatches.
      const target = findCommand(item.command);
      const cat = String(item.id || '').startsWith('cat:') ? String(item.id).slice(4) : '';
      if (target && target.name !== 'pick') {
        if (target.ownerOnly && !m.isOwner) {
          return m.reply(`🔒 *${prefix}${target.name}* is restricted to the bot owner.`);
        }
        if (target.groupOnly && !m.isGroup) {
          return m.reply(`👥 *${prefix}${target.name}* only works inside a group.`);
        }
        if (target.adminOnly && m.isGroup && !isAdmin && !m.isOwner) {
          return m.reply(`🛡️ *${prefix}${target.name}* needs group admin rights.`);
        }
        await target.execute({
          sock,
          m,
          args: cat ? [cat] : [],
          text: cat,
          prefix,
          cmdName: target.name,
          settings,
          config,
          groupMeta,
          isAdmin,
          isBotAdmin,
          botRuntime
        });
        return;
      }

      await m.reply(
        sciFiCard('RUNNING ⚡', [
          `You picked *${item.label}*`,
          '',
          `Type  *${prefix}${item.command}*  to open it, or reply with anything else.`,
          item.description ? `\n_${item.description}_` : ''
        ].filter(Boolean))
      );
    }
  },

  {
    name: 'categories',
    aliases: ['menucats', 'explore'],
    category: 'core',
    desc: 'Tap-through category picker for the command menu.',

    async execute({ sock, m, prefix, cached }) {
      const commands = cached?.commands || [];
      const grouped = {};
      for (const c of commands) {
        const cat = c.category || 'tools';
        (grouped[cat] ||= []).push(c);
      }

      const cats = Object.keys(grouped).sort();
      const spec = {
        title: 'TEXMEX-MD',
        body: `${commands.length} commands across ${cats.length} categories.\nPick a category to explore.`,
        footer: 'Tap · Or reply with .pick <n>',
        buttonText: 'Open',
        sections: [
          {
            title: 'Categories',
            rows: cats.slice(0, 10).map((cat) => ({
              id: `cat:${cat}`,
              title: CATEGORY_LABELS[cat] || cat,
              description: `${grouped[cat].length} commands`
            }))
          }
        ]
      };

      const items = cats.slice(0, 10).map((cat) => ({
        id: `cat:${cat}`,
        label: CATEGORY_LABELS[cat] || cat,
        command: 'menu',
        description: `${grouped[cat].length} commands`
      }));

      stateStore().set(m.chat, { items, at: Date.now(), kind: 'category' });

      const res = await sendSelectable(sock, m.chat, spec, { quoted: m.raw, prefix });
      if (res.method === 'list' || res.method === 'buttons') return; // native sheet shown

      await m.reply(
        sciFiCard('EXPLORE COMMANDS 🧭', [
          `Pick a category — reply with its number:`,
          '',
          ...cats.slice(0, 10).map(
            (cat, i) =>
              `${i + 1}. *${CATEGORY_LABELS[cat] || cat}*  _(${grouped[cat].length})_`
          ),
          '',
          `Or type  *${prefix}menu <category>*  directly.`
        ])
      );
    }
  }
];

/** Exported so `.menu` can offer the selectable view on request. */
export async function sendCommandPicker(sock, m, commands, prefix = '.') {
  const prioritised = Object.keys(BLURBS)
    .map((name) => commands.find((c) => c.name === name))
    .filter(Boolean);

  const list = prioritised.length >= 3 ? prioritised : commands.slice(0, 10);
  const items = list.map((c) => ({
    id: `cmd:${c.name}`,
    label: c.name,
    command: c.name,
    description: BLURBS[c.name] || c.desc || ''
  }));

  if (!globalThis.__texmexMenuState) globalThis.__texmexMenuState = new Map();
  globalThis.__texmexMenuState.set(m.chat, { items, at: Date.now(), kind: 'command' });

  const spec = {
    title: 'TEXMEX-MD',
    body: `Pick something to run — one tap.`,
    footer: `${commands.length} commands total`,
    buttonText: 'Commands',
    sections: [
      {
        title: 'Popular',
        rows: items.slice(0, 10).map((i) => ({
          id: i.id,
          title: i.label,
          description: i.description
        }))
      }
    ]
  };

  const res = await sendSelectable(sock, m.chat, spec, { quoted: m.raw, prefix });
  return res;
}
