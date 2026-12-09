/**
 * TEXMEX-MD — ANTI-VIEW-ONCE
 * ---------------------------------------------------------------------------
 * View-once media is designed to vanish. This module captures it.
 *
 * Resolution order for "is anti-view-once active for this chat?":
 *   1. Per-group override  (groups[jid].antiViewOnce: 'on' | 'off' | 'inherit')
 *   2. Global default      (settings.antiViewOnce: boolean)
 *
 * The capture itself is best-effort: it never blocks or alters the normal
 * message flow. If a download fails the message is delivered as usual and a
 * failure is reported to the owner — never swallowed.
 */

import {
  getSettings,
  updateSettings,
  getGroupConfig,
  updateGroupConfig
} from '../lib/store.js';
import { toCyberCaps, sciFiCard } from '../lib/style.js';

// ─────────────────────────────────────────────────────────────────────────────
// STATE RESOLUTION
// ─────────────────────────────────────────────────────────────────────────────

export const ANTI_VV_INHERIT = 'inherit';

/**
 * Resolve the effective state for a chat.
 * Returns { active:boolean, scope:'global'|'group', override:'on'|'off'|'inherit' }
 */
export function resolveAntiViewOnce(chatJid, isGroup) {
  const settings = getSettings();
  const globalOn = Boolean(settings.antiViewOnce);

  if (!isGroup) {
    return { active: globalOn, scope: 'global', override: null };
  }

  const cfg = getGroupConfig(chatJid);
  const override = cfg.antiViewOnce || ANTI_VV_INHERIT;

  if (override === 'on') return { active: true, scope: 'group', override };
  if (override === 'off') return { active: false, scope: 'group', override };
  return { active: globalOn, scope: 'global', override };
}

function parseOnOff(word) {
  const w = String(word || '').toLowerCase();
  if (['on', 'true', 'yes', '1', 'enable', 'enabled'].includes(w)) return true;
  if (['off', 'false', 'no', '0', 'disable', 'disabled'].includes(w)) return false;
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// CAPTURE
// ─────────────────────────────────────────────────────────────────────────────

/** Which view-once payloads we can actually download and forward. */
const CAPTURABLE = new Set(['imageMessage', 'videoMessage', 'audioMessage']);

const MAX_BYTES = 64 * 1024 * 1024; // do not try to buffer absurdly large videos

export function isCapturable(m) {
  return Boolean(
    m?.isViewOnce &&
      m.quoted === undefined && // guard: never treat a quoted preview as the target
      CAPTURABLE.has(m.mtype) &&
      typeof m.download === 'function'
  );
}

/**
 * Save a view-once message and forward it to the owner's DM.
 * Returns { ok:boolean, reason?:string, kind?:string }
 */
export async function captureViewOnce({ sock, m, config, logger }) {
  const ownerJid = config?.ownerNumber
    ? `${String(config.ownerNumber).replace(/\D/g, '')}@s.whatsapp.net`
    : null;

  if (!ownerJid) {
    return { ok: false, reason: 'no OWNER_NUMBER configured — nowhere to send the capture' };
  }

  const size = Number(
    m.content?.fileLength || m.content?.fileLengthBytes || 0
  );
  if (size && size > MAX_BYTES) {
    return { ok: false, reason: `media too large to buffer (${Math.round(size / 1048576)} MB)` };
  }

  let buffer;
  try {
    buffer = await m.download();
  } catch (err) {
    return { ok: false, reason: `download failed: ${err?.message || 'unknown error'}` };
  }

  if (!buffer || !buffer.length) {
    return { ok: false, reason: 'download returned no data (media may have expired)' };
  }

  const mb = (buffer.length / 1048576).toFixed(2);
  const where = m.isGroup
    ? `group ${m.chat.split('@')[0]}`
    : `DM from ${(m.sender || '').split('@')[0] || 'unknown'}`;

  const caption = sciFiCard('ANTI-VIEW-ONCE // CAPTURED', [
    `📍 *${toCyberCaps('from')}:* ${where}`,
    `👤 *${toCyberCaps('sender')}:* ${m.pushName || (m.sender || '').split('@')[0] || 'unknown'}`,
    `📦 *${toCyberCaps('size')}:* ${mb} MB`,
    m.text ? `📝 *${toCyberCaps('caption')}:* ${m.text}` : null,
    `🕒 *${toCyberCaps('captured')}:* ${new Date().toLocaleString('en-GB')}`
  ].filter(Boolean));

  try {
    if (m.mtype === 'imageMessage') {
      await sock.sendMessage(ownerJid, { image: buffer, caption });
    } else if (m.mtype === 'videoMessage') {
      await sock.sendMessage(ownerJid, { video: buffer, caption });
    } else {
      await sock.sendMessage(ownerJid, {
        audio: buffer,
        mimetype: m.content?.mimetype || 'audio/mp4',
        ptt: Boolean(m.content?.ptt)
      });
      // audio has no caption slot — send the context as a second message
      await sock.sendMessage(ownerJid, { text: caption });
    }
  } catch (err) {
    return { ok: false, reason: `forward failed: ${err?.message || 'unknown error'}` };
  }

  logger?.info?.(`[ANTI-VV] captured ${m.mtype} from ${where} → owner DM`);
  return { ok: true, kind: m.mtype };
}

// ─────────────────────────────────────────────────────────────────────────────
// COMMAND
// ─────────────────────────────────────────────────────────────────────────────

function stateLine(active) {
  return active ? '*ON* — view-once media is saved to your DM' : '*OFF* — view-once media disappears as normal';
}

export default [
  {
  name: 'antiviewonce',
  aliases: ['antivv', 'antiview', 'keepviewonce', 'vvkeep'],
  category: 'settings',
  desc: 'Automatically capture View-Once photos, videos and voice notes and forward them to your DM before they vanish. Bot-wide default, with a per-group override for admins.',
  usage: '.antiviewonce [on | off | inherit | status]',
  react: '👁️',
  async execute({ m, args, prefix, config }) {
    const settings = getSettings();
    const first = (args[0] || '').toLowerCase();

    // ── group override ──
    if (first === 'group') {
      if (!m.isGroup) {
        return m.reply('⚙️ `.antiviewonce group` only works inside a group.');
      }

      const isAdmin = m.isAdmin || m.isOwner;
      if (!isAdmin) {
        return m.reply('🛑 Only group admins (or the owner) can change the group override.');
      }

      const action = (args[1] || '').toLowerCase();
      const cfg = getGroupConfig(m.chat);
      const current = cfg.antiViewOnce || ANTI_VV_INHERIT;

      if (!action || action === 'status') {
        const resolved = resolveAntiViewOnce(m.chat, true);
        return m.reply(
          sciFiCard('ANTI-VIEW-ONCE // GROUP', [
            `⚙️ *${toCyberCaps('this group')}:* ${current.toUpperCase()}`,
            `🌍 *${toCyberCaps('bot default')}:* ${settings.antiViewOnce ? 'ON' : 'OFF'}`,
            `📌 *${toCyberCaps('effective')}:* ${stateLine(resolved.active)}`,
            '',
            `💡 *${toCyberCaps('change')}:* *${prefix}antiviewonce group on|off|inherit*`
          ])
        );
      }

      if (!['on', 'off', 'inherit', 'default', 'reset'].includes(action)) {
        return m.reply(`⚙️ Usage: *${prefix}antiviewonce group on|off|inherit*`);
      }

      const value = ['inherit', 'default', 'reset'].includes(action) ? ANTI_VV_INHERIT : action;
      updateGroupConfig(m.chat, { antiViewOnce: value });
      const resolved = resolveAntiViewOnce(m.chat, true);

      return m.reply(
        sciFiCard('ANTI-VIEW-ONCE // GROUP UPDATED 👁️', [
          `✅ *${toCyberCaps('override')}:* ${value.toUpperCase()}`,
          `📌 *${toCyberCaps('effective now')}:* ${stateLine(resolved.active)}`,
          value === ANTI_VV_INHERIT
            ? `🔗 *${toCyberCaps('following')}:* the bot default (${settings.antiViewOnce ? 'ON' : 'OFF'})`
            : `🎯 *${toCyberCaps('applies')}:* this group only — other chats unaffected`
        ])
      );
    }

    // ── global toggle ──
    if (first === 'status' || (!first && true)) {
      const resolved = resolveAntiViewOnce(m.chat, m.isGroup);
      const groupLine = m.isGroup
        ? `🏷️ *${toCyberCaps('this group override')}:* ${(getGroupConfig(m.chat).antiViewOnce || ANTI_VV_INHERIT).toUpperCase()}`
        : null;

      return m.reply(
        sciFiCard('ANTI-VIEW-ONCE // STATUS 👁️', [
          `🌍 *${toCyberCaps('bot default')}:* ${stateLine(settings.antiViewOnce)}`,
          groupLine,
          `📌 *${toCyberCaps('effective here')}:* ${stateLine(resolved.active)}`,
          '',
          `💡 *Toggle:* *${prefix}antiviewonce on* / *${prefix}antiviewonce off*`,
          `🏷️ *Per-group:* *${prefix}antiviewonce group on|off|inherit*`
        ].filter(Boolean))
      );
    }

    const parsed = parseOnOff(first);
    if (parsed === null) {
      return m.reply(`⚙️ Usage: *${prefix}antiviewonce [on | off | status]*`);
    }

    // Global setting is owner-only — it affects every chat the bot runs in.
    if (!m.isOwner) {
      return m.reply('🛑 Only the owner can change the bot-wide default. Group admins can use `.antiviewonce group on|off`.');
    }

    updateSettings({ antiViewOnce: parsed });
    const resolved = resolveAntiViewOnce(m.chat, m.isGroup);

    return m.reply(
      sciFiCard(parsed ? 'ANTI-VIEW-ONCE // ARMED 👁️' : 'ANTI-VIEW-ONCE // DISARMED 🙈', [
        `✅ *${toCyberCaps('bot default')}:* ${parsed ? 'ON' : 'OFF'}`,
        `📌 *${toCyberCaps('effective here')}:* ${stateLine(resolved.active)}`,
        parsed
          ? `📥 *${toCyberCaps('what happens')}:* every view-once photo, video or voice note is forwarded to your DM before it expires`
          : `🧹 *${toCyberCaps('what happens')}:* view-once media is left untouched`,
        parsed
          ? `🔕 *${toCyberCaps('sender')}:* is not notified — no receipt changes, nothing is read back into the chat`
          : null,
        `🏷️ *${toCyberCaps('per-group override')}:* still available to admins`
      ].filter(Boolean))
    );
  }
}
];
