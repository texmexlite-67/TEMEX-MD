/**
 * TEXMEX-MD — SETTINGS, THEME, VIDEO-STATUS, WIFI SPEEDTEST & MUSIC
 * ---------------------------------------------------------------------------
 * Adds the commands requested for exploring/configuring the bot:
 *
 *   .settings            interactive explorer + editor for every config value
 *   .theme [name]        WhatsApp chat theme presets (colour/tone of replies)
 *   .tostatusvideo       push a video (reply / link / caption) to WhatsApp Status
 *   .speedtest           live WiFi / network speed test
 *   .music <query>       search + fetch music tracks
 */

import os from 'node:os';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';

import { getSettings, updateSettings, incrementStat } from '../lib/store.js';
import { toCyberCaps, sciFiCard, sciFiHeader, DEV_SIGNATURE } from '../lib/style.js';
import config from '../config.js';

const execAsync = promisify(exec);

// ─────────────────────────────────────────────────────────────────────────────
// THEME PRESETS — applied to how the bot renders its own replies
// ─────────────────────────────────────────────────────────────────────────────
export const THEMES = {
  nothi: {
    label: 'Nothi Ink',
    emoji: '🖤',
    accent: '#E9DFC9',
    desc: 'Cream on ink — calm, editorial, minimal',
    head: (t) => `▸ ${t}`,
    bullet: '·'
  },
  cyber: {
    label: 'Cyber Nexus',
    emoji: '⚡',
    accent: '#F5C400',
    desc: 'Default TEXMEX yellow-on-black sci-fi',
    head: (t) => `⚡ ${t}`,
    bullet: '▸'
  },
  neon: {
    label: 'Neon Tokyo',
    emoji: '🌸',
    accent: '#FF3D9A',
    desc: 'Hot pink synthwave energy',
    head: (t) => `🌸 ${t}`,
    bullet: '▹'
  },
  matrix: {
    label: 'Matrix',
    emoji: '🟢',
    accent: '#00FF88',
    desc: 'Terminal green on black',
    head: (t) => `🟢 ${t}`,
    bullet: '>'
  },
  sky: {
    label: 'Sky',
    emoji: '🩵',
    accent: '#A8D1F4',
    desc: 'Soft blue studio tones',
    head: (t) => `🩵 ${t}`,
    bullet: '·'
  },
  ember: {
    label: 'Ember',
    emoji: '🔥',
    accent: '#FF6B35',
    desc: 'Warm amber studio glow',
    head: (t) => `🔥 ${t}`,
    bullet: '▸'
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// SETTINGS SCHEMA — one row per configurable value
// ─────────────────────────────────────────────────────────────────────────────
const SETTING_ROWS = [
  { key: 'prefix', label: 'Command Prefix', type: 'string', group: 'Core', hint: '.prefix !' },
  { key: 'mode', label: 'Bot Mode', type: 'enum', values: ['public', 'private', 'group'], group: 'Core' },
  { key: 'theme', label: 'Reply Theme', type: 'enum', values: Object.keys(THEMES), group: 'Core' },
  { key: 'autoRead', label: 'Auto Read', type: 'bool', group: 'Behaviour' },
  { key: 'autoGreet', label: 'Answer "hi" / "hello" (no prefix)', type: 'bool', group: 'Behaviour' },
  { key: 'autoTyping', label: 'Auto Typing Indicator', type: 'bool', group: 'Behaviour' },
  { key: 'autoRecording', label: 'Auto Recording Indicator', type: 'bool', group: 'Behaviour' },
  { key: 'autoStatusView', label: 'Auto View Status', type: 'bool', group: 'Status' },
  { key: 'autoStatusReact', label: 'Auto React To Status', type: 'bool', group: 'Status' },
  { key: 'statusReactEmoji', label: 'Status React Emoji', type: 'string', group: 'Status', hint: '.settings statusReactEmoji 💚' },
  { key: 'antiDelete', label: 'Anti-Delete', type: 'enum', values: ['off', 'chat', 'dm'], group: 'Protection' },
  { key: 'antiCall', label: 'Anti-Call', type: 'enum', values: ['off', 'reject', 'block'], group: 'Protection' },
  { key: 'antiViewOnce', label: 'Anti-View-Once (save to DM)', type: 'bool', group: 'Protection' },
  { key: 'chatbotMode', label: 'AI Chatbot', type: 'enum', values: ['off', 'dm', 'group', 'all'], group: 'AI' },
  { key: 'autoVoice', label: 'Auto Voice Replies', type: 'bool', group: 'AI' },
  { key: 'ttsVoice', label: 'TTS Voice', type: 'string', group: 'AI', hint: '.setvoice andrew' },
  { key: 'cooldownSeconds', label: 'Command Cooldown (s)', type: 'number', group: 'Limits' },
  { key: 'multiPrefix', label: 'Multi Prefix', type: 'bool', group: 'Limits' }
];

const bool = (v) => (v ? 'ON' : 'OFF');
const fmt = (row, val) => {
  if (row.type === 'bool') return bool(val);
  if (val === undefined || val === null || val === '') return '—';
  return String(val);
};

function renderSettingsCard(settings, prefix) {
  const groups = [...new Set(SETTING_ROWS.map((r) => r.group))];
  const lines = [];

  for (const g of groups) {
    lines.push(`*${toCyberCaps(g)}*`);
    for (const row of SETTING_ROWS.filter((r) => r.group === g)) {
      const val = fmt(row, settings[row.key]);
      lines.push(`  ${row.label.padEnd(26, ' ')} ${val}`);
    }
    lines.push('');
  }

  lines.push(
    `*${toCyberCaps('change a value')}:* *${prefix}settings <key> <value>*`,
    `*${toCyberCaps('explore one')}:* *${prefix}settings <key>*`
  );

  return sciFiCard('SETTINGS // BOT CONTROL ⚙️', lines);
}

// ─────────────────────────────────────────────────────────────────────────────
// SPEED TEST — latency + download + upload sample
// ─────────────────────────────────────────────────────────────────────────────
async function measureLatency(url, samples = 3) {
  const times = [];
  for (let i = 0; i < samples; i += 1) {
    const t0 = Date.now();
    try {
      await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(6000) });
      times.push(Date.now() - t0);
    } catch {
      /* skip failed sample */
    }
  }
  if (!times.length) return null;
  return Math.round(times.reduce((a, b) => a + b, 0) / times.length);
}

async function measureDownload(bytes = 6_000_000) {
  // Cloudflare's speed endpoint is widely reachable and CORS-safe for server use.
  const url = `https://speed.cloudflare.com/__down?bytes=${bytes}`;
  const t0 = Date.now();
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`download endpoint ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const secs = (Date.now() - t0) / 1000;
  if (!secs) return 0;
  return (buf.length * 8) / secs / 1_000_000; // Mbps
}

async function measureUpload(bytes = 1_500_000) {
  const url = 'https://speed.cloudflare.com/__up';
  const payload = Buffer.alloc(bytes, 1);
  const t0 = Date.now();
  const res = await fetch(url, {
    method: 'POST',
    body: payload,
    signal: AbortSignal.timeout(20000)
  });
  if (!res.ok) throw new Error(`upload endpoint ${res.status}`);
  const secs = (Date.now() - t0) / 1000;
  if (!secs) return 0;
  return (bytes * 8) / secs / 1_000_000;
}

const mbps = (n) => (Number.isFinite(n) ? `${n.toFixed(2)} Mbps` : 'unavailable');

// ─────────────────────────────────────────────────────────────────────────────
// MUSIC — SnapTube-style search (InnerTube) + yt-dlp fetch
// ─────────────────────────────────────────────────────────────────────────────
async function searchMusic(query, limit = 6) {
  const { searchYouTube } = await import('../lib/snaptube.js');
  const hits = await searchYouTube(query, limit);
  return hits.map((v) => ({
    title: v.title,
    author: v.author || '',
    url: v.url,
    id: v.id,
    seconds: v.seconds,
    timestamp: v.duration,
    thumbnail: v.thumb
  }));
}

const dur = (s) => {
  const m = Math.floor((s || 0) / 60);
  const r = (s || 0) % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
};

export default [
  // ───────────────────────────────────────────────────────────────────────────
  {
    name: 'settings',
    aliases: ['cfg', 'config', 'prefs', 'preferences'],
    category: 'core',
    desc: 'Explore and change every bot setting (interactive config explorer)',
    usage: '.settings [key] [value]',
    react: '⚙️',
    async execute({ m, args, prefix, botRuntime }) {
      const settings = { ...getSettings(), theme: getSettings().theme || 'nothi' };
      const [key, ...rest] = args;
      const value = rest.join(' ').trim();

      // No args → full explorer
      if (!key) {
        await m.reply(renderSettingsCard(settings, prefix));
        return;
      }

      const row = SETTING_ROWS.find(
        (r) => r.key.toLowerCase() === key.toLowerCase() || r.label.toLowerCase() === key.toLowerCase()
      );

      if (!row) {
        const near = SETTING_ROWS.map((r) => r.key).filter((k) =>
          k.toLowerCase().includes(key.toLowerCase())
        );
        await m.reply(
          sciFiCard('SETTINGS // NOT FOUND ⚠️', [
            `No setting called *${key}*.`,
            near.length ? `Did you mean: ${near.map((k) => `*${k}*`).join(', ')}` : '',
            `Send *${prefix}settings* to see every option.`
          ].filter(Boolean))
        );
        return;
      }

      // Read one value
      if (!value) {
        const cur = fmt(row, settings[row.key]);
        await m.reply(
          sciFiCard(`SETTING // ${row.label.toUpperCase()} ⚙️`, [
            `Key        *${row.key}*`,
            `Value      *${cur}*`,
            `Type       ${row.type}${row.values ? ` (${row.values.join(' | ')})` : ''}`,
            row.hint ? `Example    ${row.hint}` : '',
            '',
            `Change it  *${prefix}settings ${row.key} <value>*`
          ].filter(Boolean))
        );
        return;
      }

      // Coerce + validate
      let parsed;
      if (row.type === 'bool') {
        const v = value.toLowerCase();
        if (['on', 'true', 'yes', '1', 'enable'].includes(v)) parsed = true;
        else if (['off', 'false', 'no', '0', 'disable'].includes(v)) parsed = false;
        else {
          await m.reply(`⚠️ *${row.key}* expects *on* or *off*.`);
          return;
        }
      } else if (row.type === 'number') {
        const n = Number.parseInt(value, 10);
        if (!Number.isFinite(n)) {
          await m.reply(`⚠️ *${row.key}* expects a number.`);
          return;
        }
        parsed = n;
      } else if (row.type === 'enum') {
        const v = value.toLowerCase();
        if (!row.values.includes(v)) {
          await m.reply(`⚠️ *${row.key}* must be one of: ${row.values.map((x) => `*${x}*`).join(' | ')}`);
          return;
        }
        parsed = v;
      } else {
        parsed = value;
      }

      updateSettings({ [row.key]: parsed });

      // Theme changes need an immediate re-render acknowledgement.
      if (row.key === 'theme' && THEMES[parsed]) {
        const t = THEMES[parsed];
        await m.reply(
          sciFiCard('THEME // APPLIED 🎨', [
            `${t.emoji} *${t.label}*`,
            t.desc,
            `Accent ${t.accent}`,
            '',
            `Preview  ${t.head('This is how replies look')}`,
            `         ${t.bullet} bullet · ${t.bullet} bullet`
          ])
        );
        return;
      }

      await m.reply(
        sciFiCard('SETTING // UPDATED ✅', [
          `Key     *${row.key}*`,
          `Value   *${fmt(row, parsed)}*`,
          '',
          `See all  *${prefix}settings*`
        ])
      );
      void botRuntime;

      // Apply live side effects where the engine supports it
      try {
        if (row.key === 'prefix' && botRuntime?.syncFreezePresence) await botRuntime.syncFreezePresence();
      } catch {}
    }
  },

  // ───────────────────────────────────────────────────────────────────────────
  {
    name: 'theme',
    aliases: ['themes', 'skins', 'settheme', 'chattheme'],
    category: 'core',
    desc: 'Change the bot reply theme — for yourself, this chat, or everyone',
    usage: '.theme [name] [self|chat|all] | .theme status | .theme reset [self|chat|all]',
    react: '🎨',
    async execute({ m, args, prefix }) {
      const {
        CHAT_THEMES, THEME_NAMES, setTheme, clearTheme, themeState, themedCard
      } = await import('../lib/themes.js');

      const first = (args[0] || '').toLowerCase();
      const second = (args[1] || '').toLowerCase();

      // ── .theme status ────────────────────────────────────────────────────
      if (first === 'status' || first === 'now') {
        const st = themeState({ chat: m.chat, user: m.sender });
        const active = CHAT_THEMES[st.resolved] || CHAT_THEMES.nothi;
        await m.reply(
          themedCard('THEME STATUS 🎨', [
            `Active here  *${active.label}* (${active.emoji})`,
            `Because      ${st.source === 'default' ? 'default setting' : st.source + ' override'}`,
            '',
            `Everyone     ${st.global ? '*' + st.global + '*' : '_default_'}`,
            `This chat    ${st.thisChat ? '*' + st.thisChat + '*' : '_follows everyone_'}`,
            `You (self)   ${st.thisUser ? '*' + st.thisUser + '*' : '_follows everyone_'}`,
            '',
            `Change  *${prefix}theme <name> self|chat|all*`
          ], { theme: st.resolved })
        );
        return;
      }

      // ── .theme reset <scope> ─────────────────────────────────────────────
      if (first === 'reset' || first === 'clear' || first === 'default') {
        const scope = ['self', 'me', 'chat', 'group', 'all', 'everyone'].includes(second)
          ? second
          : 'chat';

        if (scope === 'all' || scope === 'everyone') clearTheme('all');
        else if (scope === 'self' || scope === 'me') clearTheme('self', { user: m.sender });
        else clearTheme('chat', { chat: m.chat });

        const st = themeState({ chat: m.chat, user: m.sender });
        await m.reply(
          themedCard('THEME // RESET 🎨', [
            `Cleared the *${scope}* override.`,
            `Now using *${st.resolved}*`
          ], { theme: st.resolved })
        );
        return;
      }

      // ── .theme  (no name) → list ─────────────────────────────────────────
      if (!first) {
        const st = themeState({ chat: m.chat, user: m.sender });
        const lines = Object.entries(CHAT_THEMES).map(([k, t]) => {
          const mark = k === st.resolved ? '●' : ' ';
          return `${mark} ${t.emoji} *${k}* — ${t.label}\n     ${t.desc}`;
        });
        lines.push(
          '',
          '*Apply*',
          `  ${prefix}theme <name> self   → only you see it`,
          `  ${prefix}theme <name> chat   → this chat (everyone here)`,
          `  ${prefix}theme <name> all    → every chat the bot is in`,
          '',
          `*Status*  ${prefix}theme status`,
          `*Reset*   ${prefix}theme reset chat|self|all`
        );
        await m.reply(themedCard('THEME // PICK A LOOK 🎨', lines, { theme: st.resolved }));
        return;
      }

      // ── .theme <name> [scope] → apply ────────────────────────────────────
      if (!CHAT_THEMES[first]) {
        const guess = THEME_NAMES.find((n) => n.startsWith(first.slice(0, 2)));
        await m.reply(
          `⚠️ No theme called *${first}*.\n` +
            `Available: ${THEME_NAMES.join(', ')}` +
            (guess ? `\nDid you mean *${guess}*?` : '') +
            `\n\nUsage: *${prefix}theme <name> self|chat|all*`
        );
        return;
      }

      const wanted = first;
      const scope =
        second === 'self' || second === 'me'
          ? 'self'
          : second === 'all' || second === 'everyone' || second === 'global'
            ? 'all'
            : 'chat'; // default: this chat

      // "all" reaches every chat, so gate it behind owner
      const ownerOnly = scope === 'all';
      if (ownerOnly && !m.isOwner) {
        await m.reply(
          `🔒 *${prefix}theme ${wanted} all* affects every chat the bot is in, so it is owner-only.\n` +
            `You can still use *${prefix}theme ${wanted} self* or *${prefix}theme ${wanted} chat*.`
        );
        return;
      }

      setTheme(scope, wanted, { chat: m.chat, user: m.sender });

      const t = CHAT_THEMES[wanted];
      const scopeLabel =
        scope === 'self'
          ? 'only you'
          : scope === 'all'
            ? 'everyone, every chat'
            : 'everyone in this chat';

      await m.reply(
        themedCard('THEME // APPLIED 🎨', [
          `${t.emoji} *${t.label}*`,
          t.desc,
          '',
          `Scope  *${scopeLabel}*`,
          '',
          '_Preview:_',
          ...themedCard('SAMPLE REPLY', ['Bullets look like this', 'Cards look like this'], {
            theme: wanted
          }).split('\n')
        ], { theme: wanted })
      );
    }
  },

  // ───────────────────────────────────────────────────────────────────────────
  {
    name: 'tostatusvideo',
    aliases: ['videostatus', 'pushvideo', 'statusvideo', 'vstatus'],
    category: 'status',
    desc: 'Push a video to your WhatsApp Status (reply to a video, or pass a URL)',
    usage: '.tostatusvideo (reply to video) | .tostatusvideo <video-url> [caption]',
    react: '🎬',
    async execute({ sock, m, args, prefix }) {
      const caption = args.filter((a) => !/^https?:\/\//i.test(a)).join(' ').trim();
      const url = args.find((a) => /^https?:\/\//i.test(a)) || '';

      try {
        // Source 1: replied video
        if (m.quoted?.isMedia && /video/i.test(m.quoted.type || '')) {
          const buf = await m.quoted.download();
          if (!buf || buf.length < 20000) throw new Error('Quote too small / not a video');
          await sock.sendMessage(
            'status@broadcast',
            { video: buf, caption: caption || '' },
            {
              statusJidList: [
                m.sender,
                sock.user?.id,
                ...(Array.isArray(getSettings().statusAudience) ? getSettings().statusAudience : [])
              ].filter(Boolean)
            }
          );
          await m.reply('🎬 Video pushed to your *WhatsApp Status* ✅');
          return;
        }

        // Source 2: direct URL — hand to the downloader helpers
        if (url) {
          const { downloadVideoBuffer } = await import('../lib/media-fetch.js').catch(() => ({}));
          let buf = null;
          if (typeof downloadVideoBuffer === 'function') {
            buf = await downloadVideoBuffer(url);
          } else {
            const res = await fetch(url, { signal: AbortSignal.timeout(45000) });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            buf = Buffer.from(await res.arrayBuffer());
          }
          if (!buf || buf.byteLength < 20000) throw new Error('Downloaded video too small');
          if (/^\s*<(!doctype|html)/i.test(buf.slice(0, 64).toString())) {
            throw new Error('URL returned a web page, not a video');
          }
          await sock.sendMessage(
            'status@broadcast',
            { video: buf, caption: caption || '' },
            { statusJidList: [m.sender, sock.user?.id].filter(Boolean) }
          );
          await m.reply('🎬 Video pushed to your *WhatsApp Status* ✅');
          return;
        }

        await m.reply(
          sciFiCard('VIDEO TO STATUS 🎬', [
            `*Reply* to any video with *${prefix}tostatusvideo*`,
            `*Or send* a link: *${prefix}tostatusvideo https://…/clip.mp4 My caption*`,
            '',
            'The video is posted to your Status instantly.'
          ])
        );
      } catch (err) {
        await m.reply(`⚠️ Could not push video: ${err.message}`);
      }
    }
  },

  // ───────────────────────────────────────────────────────────────────────────
  {
    name: 'speedtest',
    aliases: ['netspeed', 'wifi', 'internetspeed', 'pingtest'],
    category: 'tools',
    desc: 'Live WiFi / network speed test (latency, download, upload)',
    usage: '.speedtest',
    react: '📶',
    async execute({ m }) {
      incrementStat?.('speedtests');
      await m.reply('📶 Running network speed test… this takes a few seconds.');

      const t0 = Date.now();
      const [latency, down, up] = await Promise.all([
        measureLatency('https://speed.cloudflare.com/__down?bytes=0').catch(() => null),
        measureDownload().catch(() => null),
        measureUpload().catch(() => null)
      ]);
      const elapsed = ((Date.now() - t0) / 1000).toFixed(1);

      const grade =
        down === null ? 'unknown' : down > 80 ? 'EXCELLENT' : down > 30 ? 'GOOD' : down > 8 ? 'FAIR' : 'SLOW';

      const host = os.hostname();
      await m.reply(
        sciFiCard('WIFI SPEED TEST 📶', [
          `*Latency*     ${latency !== null ? `${latency} ms` : 'unavailable'}`,
          `*Download*    ${mbps(down)}`,
          `*Upload*      ${mbps(up)}`,
          `*Grade*       ${grade}`,
          `*Node*        ${host}`,
          `*Took*        ${elapsed}s`,
          '',
          '_Measured against speed.cloudflare.com_'
        ])
      );
    }
  },

  // ───────────────────────────────────────────────────────────────────────────
  {
    name: 'music',
    aliases: ['song', 'play', 'track', 'spotify'],
    category: 'download',
    desc: 'Search and download music (audio) by name or link',
    usage: '.music <song name | artist>  ·  .music 2 (pick result)',
    react: '🎵',
    async execute({ sock, m, args, prefix }) {
      const query = args.join(' ').trim();
      if (!query) {
        await m.reply(
          sciFiCard('MUSIC HUB 🎵', [
            `Search   *${prefix}music <song or artist>*`,
            `Pick     *${prefix}music 2*  (choose result #2)`,
            `Link     *${prefix}music https://youtu.be/…*`,
            '',
            `Related  *${prefix}ytmp3* · *${prefix}ytmp4* · *${prefix}voice*`
          ])
        );
        return;
      }

      const cacheKey = `music:${m.chat}`;
      const cache = globalThis.__texmexMusicCache;

      // ── Numeric pick → download that result from the cached list ──────────
      const pick = Number.parseInt(query, 10);
      if (Number.isFinite(pick) && cache?.has(cacheKey)) {
        const list = cache.get(cacheKey);
        const target = list[pick - 1];
        if (!target) {
          await m.reply(`⚠️ Pick a number between 1 and ${list.length}.`);
          return;
        }
        await m.reply(`🎵 Downloading *${target.title}*…`);
        let dlFile = null;
        try {
          const { downloadAudio, cleanup, fmtBytes } = await import('../lib/snaptube.js');
          const dl = await downloadAudio(target.url, { maxBytes: 100 * 1048576 });
          dlFile = dl.file;
          const buf = await fsp.readFile(dl.file);

          if (!buf || buf.byteLength < 20000) {
            await m.reply(
              `⚠️ Could not fetch audio for *${target.title}*.\nTry *${prefix}ytmp3 ${target.url}*`
            );
            return;
          }

          const safeName = target.title.replace(/[^\w\s-]/g, '').trim().slice(0, 60) || 'track';
          const isWebm = /webm|opus/i.test(dl.ext || '') || /webm|opus/i.test(String(buf.subarray?.(0, 64)));

          await sock.sendMessage(
            m.chat,
            {
              audio: buf,
              mimetype: isWebm ? 'audio/webm' : 'audio/mp4',
              ptt: false,
              fileName: `${safeName}.${isWebm ? 'webm' : 'm4a'}`
            },
            { quoted: m.raw }
          );

          await m.reply(`✅ Sent *${safeName}* · ${fmtBytes(dl.bytes)}`);
          return;
        } catch (err) {
          await m.reply(
            `⚠️ Download failed: ${String(err.message).slice(0, 120)}\nTry *${prefix}ytmp3 ${target.url}*`
          );
          return;
        } finally {
          if (dlFile) {
            const { cleanup } = await import('../lib/snaptube.js').catch(() => ({}));
            await cleanup?.(dlFile);
          }
        }
      }

      try {
        const results = await searchMusic(query, 6);
        if (!results.length) {
          await m.reply(`🔍 No music found for *${query}*`);
          return;
        }

        // Cache the list so ".music 2" can resolve on the next message
        globalThis.__texmexMusicCache = globalThis.__texmexMusicCache || new Map();
        globalThis.__texmexMusicCache.set(cacheKey, results);

        const lines = results.map(
          (r, i) =>
            `*${i + 1}.* ${r.title}\n    ${r.author} · ${r.timestamp} · ${r.views?.toLocaleString?.() || 0} views`
        );
        lines.push('', `Download  *${prefix}music <number>*  e.g. *${prefix}music 1*`);

        await m.reply(sciFiCard(`MUSIC // ${query.toUpperCase()} 🎵`, lines));
      } catch (err) {
        await m.reply(`⚠️ Music search failed: ${err.message}`);
      }
    }
  },

  // ───────────────────────────────────────────────────────────────────────────
  {
    name: 'hypertext',
    aliases: ['htext', 'animatedtext', 'textfx', 'hype', 'neontext', 'atxt'],
    category: 'tools',
    desc: 'Generate hyper-cool animated HD text — send to yourself, a group, or your Status',
    usage:
      '.hypertext <text> | .hypertext <text> --status | --group | --dm | --preset fire --size portrait',
    react: '✨',
    async execute({ sock, m, args, prefix }) {
      const { PRESETS, PRESET_NAMES, renderAnimatedText, cleanup, fmtBytes } = await import(
        '../lib/textfx.js'
      );

      // ── parse flags ──────────────────────────────────────────────────────
      let preset = 'neon';
      let size = '';
      let target = ''; // '', 'status', 'group', 'dm'
      let seconds = 4;
      const words = [];

      for (let i = 0; i < args.length; i++) {
        const a = String(args[i] || '');
        const low = a.toLowerCase();

        if ((low === '--preset' || low === '-p') && args[i + 1]) {
          preset = String(args[++i]).toLowerCase();
          continue;
        }
        if ((low === '--size' || low === '-s') && args[i + 1]) {
          size = String(args[++i]).toLowerCase();
          continue;
        }
        if ((low === '--seconds' || low === '-t') && args[i + 1]) {
          seconds = Number(args[++i]) || 4;
          continue;
        }
        if (low === '--status' || low === 'status' || low === '-st') { target = 'status'; continue; }
        if (low === '--group' || low === 'group' || low === '-g') { target = 'group'; continue; }
        if (low === '--dm' || low === '--self' || low === 'dm' || low === 'self') { target = 'dm'; continue; }
        if (low === '--list' || low === 'presets' || low === 'styles') { target = '__list'; continue; }

        words.push(a);
      }

      const text = words.join(' ').trim();

      // ── preset catalogue ─────────────────────────────────────────────────
      if (target === '__list' || (!text && !target)) {
        const lines = Object.entries(PRESETS).map(
          ([k, v]) => `${v.emoji} *${k}* — ${v.label}`
        );
        lines.push(
          '',
          '*Make one*',
          `  ${prefix}hypertext YOUR TEXT`,
          `  ${prefix}hypertext YOUR TEXT --status`,
          `  ${prefix}hypertext YOUR TEXT --group`,
          '',
          '*Options*',
          `  --preset <name>   pick a style`,
          `  --size portrait   portrait (1080x1920, default)`,
          `  --size landscape  1280x720`,
          `  --size square     1080x1080`,
          `  --seconds <n>     2 to 12`,
          '',
          `_Styles: ${PRESET_NAMES.join(', ')}_`
        );
        await m.reply(sciFiCard('HYPER TEXT // PICK A STYLE ✨', lines));
        return;
      }

      if (!text) {
        await m.reply(
          `✨ Usage: *${prefix}hypertext <your text>*\n` +
            `Add *--status*, *--group* or *--dm* to choose where it goes.\n` +
            `See styles: *${prefix}hypertext --list*`
        );
        return;
      }

      if (text.length > 220) {
        await m.reply('⚠️ Keep it under 220 characters so it stays readable.');
        return;
      }

      if (!PRESETS[preset]) {
        await m.reply(
          `⚠️ No style called *${preset}*.\nStyles: ${PRESET_NAMES.join(', ')}`
        );
        return;
      }

      // ── decide the destination ───────────────────────────────────────────
      // "group" only makes sense inside a group; otherwise treat it as a DM.
      if (target === 'group' && !m.isGroup) {
        await m.reply('ℹ️ You are not in a group, so I will send it here instead.');
        target = 'dm';
      }

      const isStatus = target === 'status';
      // Status posts are portrait; everything else is landscape by default
      const frameSize = size || (isStatus ? 'status' : 'landscape');

      await sock.sendMessage(m.chat, {
        react: { text: '✨', key: m.key }
      }).catch(() => {});

      let out = null;
      try {
        out = await renderAnimatedText(text, { preset, size: frameSize, seconds });

        if (isStatus) {
          await sock.sendMessage('status@broadcast', {
            video: { url: out.file },
            mimetype: 'video/mp4',
            caption: '',
            fileName: 'hypertext.mp4',
            ...(globalThis.__texmexStatusAudience
              ? { statusJidList: globalThis.__texmexStatusAudience }
              : {})
          });
          await m.reply(
            sciFiCard('HYPER TEXT // POSTED ✨', [
              `Style  *${PRESETS[preset].label}*`,
              `Size   *${out.width}x${out.height}*`,
              `Where  *your Status*`,
              '',
              `Make another  *${prefix}hypertext <text> --status*`
            ])
          );
          return;
        }

        // DM or group — same send, the chat id already decides
        const caption = sciFiCard('HYPER TEXT ✨', [
          `Style  *${PRESETS[preset].label}* ${PRESETS[preset].emoji}`,
          `Size   *${out.width}x${out.height}* · ${out.seconds}s`,
          `Weight ${fmtBytes(out.bytes)}`
        ]);

        await sock.sendMessage(
          m.chat,
          {
            video: { url: out.file },
            mimetype: 'video/mp4',
            caption,
            fileName: 'hypertext.mp4',
            gifPlayback: false
          },
          { quoted: m.raw }
        );
      } catch (err) {
        await m.reply(
          `⚠️ Could not render that: *${String(err.message).slice(0, 140)}*\n` +
            `Try a shorter line or a different style.`
        );
      } finally {
        if (out?.file) await cleanup(out.file);
      }
    }
  }
];

