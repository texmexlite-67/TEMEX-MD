import https from 'node:https';
import { jidNormalizedUser } from '@whiskeysockets/baileys';
import { sciFiCard } from './style.js';
import { OFFICIAL_WEB_URL } from './env.js';
import { getAllCommands } from './plugins.js';

/**
 * WELCOME / GOODBYE with the member's real WhatsApp profile photo
 * ───────────────────────────────────────────────────────────────────────────
 * WhatsApp only exposes a profile picture for contacts the bot can "see" —
 * and it returns 401/404 rather than an image for people who hide it or who
 * are not in the bot's contact graph. Every code path here therefore has a
 * graceful, attractive fallback rather than a broken image.
 */

const MAX_DP_BYTES = 6 * 1024 * 1024;

/** Fetch a URL into a Buffer, with a size ceiling. */
function fetchBuffer(url, { timeout = 15000, maxBytes = MAX_DP_BYTES } = {}) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      { timeout, headers: { 'user-agent': 'Mozilla/5.0', accept: 'image/*,*/*' } },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          return resolve(fetchBuffer(res.headers.location, { timeout, maxBytes }));
        }
        if (res.statusCode >= 400) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode}`));
        }
        const chunks = [];
        let size = 0;
        res.on('data', (c) => {
          size += c.length;
          if (size > maxBytes) {
            req.destroy(new Error('Image too large'));
            return;
          }
          chunks.push(c);
        });
        res.on('end', () => resolve(Buffer.concat(chunks)));
        res.on('error', reject);
      }
    );
    req.on('timeout', () => req.destroy(new Error('Timed out')));
    req.on('error', reject);
  });
}

/**
 * Get a member's profile picture as a Buffer.
 * @returns {Promise<{buffer:Buffer|null, url:string|null, reason?:string}>}
 */
export async function getProfilePhoto(sock, jid, { preview = true } = {}) {
  if (!jid) return { buffer: null, url: null, reason: 'no jid' };

  const candidates = [];
  // full-size first, then the preview variant
  if (preview === false) candidates.push('image');
  candidates.push('image', 'preview');

  for (const type of candidates) {
    try {
      const url = await sock.profilePictureUrl(jid, type);
      if (!url) continue;
      const buffer = await fetchBuffer(url);
      if (buffer.length < 500) continue;
      return { buffer, url, type };
    } catch {
      /* try the next variant */
    }
  }

  return {
    buffer: null,
    url: null,
    reason: 'hidden or unavailable — WhatsApp only shares a profile photo with contacts'
  };
}

function prettyNumber(jid) {
  const n = String(jid || '').split('@')[0].replace(/\D/g, '');
  return n ? `+${n}` : 'member';
}

function timeOfDay() {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}

/**
 * Build and send a welcome card.
 */
export async function sendWelcome(sock, groupJid, participantJid, { groupName, count, customText } = {}) {
  const jid = jidNormalizedUser(participantJid);
  const menu = `${OFFICIAL_WEB_URL}/`;

  const caption = sciFiCard('WELCOME ⚡', [
    customText
      ? customText
          .replace(/@user/gi, `@${prettyNumber(jid)}`)
          .replace(/@group/gi, groupName || 'the group')
          .replace(/@count/gi, String(count ?? ''))
      : `Good ${timeOfDay()}, @${prettyNumber(jid)} 👋`,
    '',
    `You joined *${groupName || 'the group'}*`,
    count ? `👥 Members  *${count}*` : '',
    '',
    `🧭 Type  *.menu*  for all ${getAllCommands().length || '200'} commands`,
    `🌐 ${menu}`,
    '',
    `_Be kind, no spam, enjoy the stay._`
  ].filter(Boolean));

  const photo = await getProfilePhoto(sock, jid);

  if (photo.buffer) {
    try {
      await sock.sendMessage(
        groupJid,
        {
          image: photo.buffer,
          caption,
          mentions: [jid]
        },
        {}
      );
      return { method: 'photo' };
    } catch {
      /* fall through to text */
    }
  }

  await sock.sendMessage(groupJid, { text: caption, mentions: [jid] });
  return { method: 'text', reason: photo.reason };
}

/**
 * Build and send a goodbye card.
 */
export async function sendGoodbye(sock, groupJid, participantJid, { groupName, count, customText } = {}) {
  const jid = jidNormalizedUser(participantJid);

  const caption = sciFiCard('GOODBYE 👋', [
    customText
      ? customText
          .replace(/@user/gi, `@${prettyNumber(jid)}`)
          .replace(/@group/gi, groupName || 'the group')
          .replace(/@count/gi, String(count ?? ''))
      : `@${prettyNumber(jid)} has left *${groupName || 'the group'}*`,
    '',
    count ? `👥 Members  *${count}*` : '',
    `🚪 Door stays open — you can rejoin any time.`,
    '',
    `_Thanks for being part of it._`
  ].filter(Boolean));

  const photo = await getProfilePhoto(sock, jid);

  if (photo.buffer) {
    try {
      await sock.sendMessage(groupJid, { image: photo.buffer, caption, mentions: [jid] }, {});
      return { method: 'photo' };
    } catch {
      /* fall through */
    }
  }

  await sock.sendMessage(groupJid, { text: caption, mentions: [jid] });
  return { method: 'text', reason: photo.reason };
}

/** A small portrait poster for a member, for `.whodis` style lookups. */
export async function memberCard(sock, jid, { name, groupName } = {}) {
  const photo = await getProfilePhoto(sock, jid);
  const lines = [
    `👤 *${name || 'Member'}*`,
    `📞 ${prettyNumber(jid)}`,
    groupName ? `👥 ${groupName}` : '',
    '',
    photo.buffer
      ? `_Profile photo fetched live from WhatsApp._`
      : `_No public profile photo — it is hidden or not shared with the bot._`
  ].filter(Boolean);
  return { buffer: photo.buffer, caption: sciFiCard('MEMBER CARD', lines), reason: photo.reason };
}
