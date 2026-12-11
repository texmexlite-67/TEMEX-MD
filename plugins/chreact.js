import { sciFiCard } from '../lib/style.js';
import config from '../config.js';
import {
  getSettings,
  updateSettings,
  getChannelReactConfig,
  setChannelReactEmojis,
  setChannelReactCount
} from '../lib/store.js';

const PRESETS = {
  grow: ['🔥', '💚', '⚡'],
  fire: ['🔥', '🔥', '💯'],
  love: ['❤️', '💚', '🙏'],
  hype: ['🚀', '⚡', '💥'],
  clean: ['👍', '✅', '💚']
};

function statusLines() {
  const cfg = getChannelReactConfig();
  const s = cfg.stats || {};
  return [
    `📡 *Auto-react:* ${cfg.enabled ? 'ON' : 'OFF'}`,
    `🎯 *Emoji pool:* ${cfg.emojis.join(' ')}`,
    `🔢 *Per post:* ${cfg.count}`,
    '',
    `📊 *Posts seen:* ${s.posts || 0}`,
    `✅ *Reacted to:* ${s.reacted || 0}`,
    s.since ? `📅 *Since:* ${String(s.since).slice(0, 10)}` : '',
    '',
    cfg.enabled
      ? '_Every new post on any channel you follow gets reactions._'
      : '_Turn it on with_ *.chreact on*'
  ].filter(Boolean);
}

export default [
  {
    name: 'chreact',
    aliases: ['channelreact', 'autochreact', 'growchannel'],
    category: 'owner',
    desc: 'Auto-react to every new WhatsApp channel post to grow the channel',
    usage: '.chreact <on | off | status>',
    ownerOnly: true,
    react: '📡',
    async execute({ m, args, prefix }) {
      const a = String(args[0] || '').toLowerCase();

      if (!a || a === 'status') {
        return m.reply(sciFiCard('CHANNEL AUTO-REACT', statusLines()));
      }

      if (['on', 'enable', 'start'].includes(a)) {
        updateSettings({ autoChannelReact: true });
        return m.reply(sciFiCard('CHANNEL AUTO-REACT', [
          '✅ *Enabled.*',
          '',
          ...statusLines(),
          '',
          `Set the emoji with  *${prefix}arc grow*`,
          `Or one emoji:      *${prefix}arc 🔥*`
        ]));
      }

      if (['off', 'disable', 'stop'].includes(a)) {
        updateSettings({ autoChannelReact: false });
        return m.reply(sciFiCard('CHANNEL AUTO-REACT', [
          '⏹️ *Disabled.*',
          '',
          'New channel posts will be ignored until you turn it back on.'
        ]));
      }

      await m.reply(
        sciFiCard('CHANNEL AUTO-REACT', [
          `⚙️ Usage: *${prefix}chreact <on | off | status>*`,
          '',
          `  ${prefix}chreact on      — start reacting`,
          `  ${prefix}chreact off     — stop`,
          `  ${prefix}chreact status  — current state`,
          '',
          `Emoji: *${prefix}arc <emoji | preset>*`
        ])
      );
    }
  },

  {
    name: 'arc',
    aliases: ['autoreactchannel', 'chreaction', 'chreactset'],
    category: 'owner',
    desc: 'Set which emoji the channel auto-react system uses',
    usage: '.arc <emoji | preset | count <1-3>>',
    ownerOnly: true,
    react: '🎯',
    async execute({ m, args, prefix }) {
      const first = String(args[0] || '').trim();
      const low = first.toLowerCase();

      // .arc  → show current + presets
      if (!first) {
        const cfg = getChannelReactConfig();
        return m.reply(
          sciFiCard('AUTO-REACT EMOJI', [
            `🎯 *Current:* ${cfg.emojis.join(' ')}`,
            `🔢 *Per post:* ${cfg.count}`,
            '',
            '*Presets:*',
            ...Object.entries(PRESETS).map(([k, v]) => `  ${prefix}arc ${k.padEnd(7)} → ${v.join(' ')}`),
            '',
            '*Custom:*',
            `  ${prefix}arc 🔥          (one emoji)`,
            `  ${prefix}arc 🔥 💚 ⚡     (a pool)`,
            `  ${prefix}arc count 2    (react with 2 per post)`
          ])
        );
      }

      // .arc count N
      if (low === 'count') {
        const r = setChannelReactCount(args[1]);
        if (!r.ok) return m.reply(`⚠️ ${r.error}`);
        return m.reply(sciFiCard('AUTO-REACT', [`✅ Reacting with *${r.count}* emoji per post.`]));
      }

      // .arc <preset>
      if (PRESETS[low]) {
        const r = setChannelReactEmojis(PRESETS[low]);
        return m.reply(
          sciFiCard('AUTO-REACT EMOJI', [
            `✅ Preset *${low}* set.`,
            '',
            `🎯 ${r.emojis.join(' ')}`
          ])
        );
      }

      // .arc <emoji…>
      const r = setChannelReactEmojis(args);
      if (!r.ok) {
        return m.reply(
          sciFiCard('AUTO-REACT EMOJI', [
            `⚠️ ${r.error}`,
            '',
            `Try  *${prefix}arc 🔥*  or  *${prefix}arc grow*`
          ])
        );
      }
      return m.reply(
        sciFiCard('AUTO-REACT EMOJI', [
          '✅ Updated.',
          '',
          `🎯 ${r.emojis.join(' ')}`,
          '',
          getChannelReactConfig().enabled
            ? '_Active — every new channel post gets these._'
            : `_Turn it on:_ *${prefix}chreact on*`
        ])
      );
    }
  }
];
