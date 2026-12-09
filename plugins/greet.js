/**
 * TEXMEX-MD — GREETING CONTROLS
 * ---------------------------------------------------------------------------
 *   .greet            show current state
 *   .greet on | off   toggle prefix-free greetings
 *   .hi / .hello      force the greeting sheet, even if the auto-reply is off
 */

import { getSettings, updateSettings } from '../lib/store.js';
import { toCyberCaps, sciFiCard } from '../lib/style.js';
import { GREETING_SHORTCUTS } from '../lib/greetings_quick.js';

function parseOnOff(w) {
  const v = String(w || '').toLowerCase();
  if (['on', 'true', 'yes', '1', 'enable'].includes(v)) return true;
  if (['off', 'false', 'no', '0', 'disable'].includes(v)) return false;
  return null;
}

export default [
  {
    name: 'greet',
    aliases: ['greetings', 'autogreet'],
    category: 'settings',
    desc: 'Toggle prefix-free greetings: when someone says "hi" or "hello" the bot answers "Poa" with a one-tap shortcut sheet. In groups it only answers when the bot is mentioned or quoted.',
    usage: '.greet [on | off]',
    react: '👋',
    async execute({ m, args, prefix }) {
      const settings = getSettings();
      const first = (args[0] || '').toLowerCase();

      if (!first || first === 'status') {
        return m.reply(
          sciFiCard('GREETINGS // STATUS 👋', [
            `👋 *${toCyberCaps('auto reply')}:* ${settings.autoGreet ? 'ON' : 'OFF'}`,
            `💬 *${toCyberCaps('answers')}:* hi · hello · hey · mambo · sasa · habari · poa`,
            `👥 *${toCyberCaps('in groups')}:* only when mentioned or quoted`,
            `⏱️ *${toCyberCaps('rate limit')}:* once per chat every 10 minutes`,
            '',
            `💡 *Toggle:* *${prefix}greet on* / *${prefix}greet off*`
          ])
        );
      }

      if (!m.isOwner) {
        return m.reply('🛑 Only the owner can change greeting behaviour.');
      }

      const val = parseOnOff(first);
      if (val === null) return m.reply(`⚙️ Usage: *${prefix}greet on|off*`);

      updateSettings({ autoGreet: val });
      return m.reply(
        sciFiCard(val ? 'GREETINGS // ON 👋' : 'GREETINGS // OFF 🔇', [
          `✅ *${toCyberCaps('auto reply')}:* ${val ? 'ON' : 'OFF'}`,
          val
            ? '💬 Prefix-free "hi" / "hello" gets answered with a shortcut sheet.'
            : '🔇 The bot now ignores prefix-free messages entirely.'
        ])
      );
    }
  },
  {
    name: 'hi',
    aliases: ['hello', 'hey', 'mambo', 'poa'],
    category: 'core',
    desc: 'Say hello and get a one-tap shortcut sheet (works even when auto-greetings are off).',
    usage: '.hi',
    react: '👋',
    async execute({ sock, m, prefix, config }) {
      // reuse the same sheet the automatic greeting sends
      const { sendSelectable } = await import('../lib/interactive.js');
      await sendSelectable(
        sock,
        m.chat,
        {
          title: config.botName,
          body: `👋 Poa. I'm *${config.botName}* — tap below, or type *${prefix}menu* for everything.`,
          footer: 'one tap to run',
          buttonText: 'Open',
          sections: [
            {
              title: 'Quick actions',
              rows: GREETING_SHORTCUTS.map((s) => ({
                id: s.id,
                title: s.label,
                description: s.hint
              }))
            }
          ]
        },
        { quoted: m.raw, prefix }
      );
    }
  }
];
