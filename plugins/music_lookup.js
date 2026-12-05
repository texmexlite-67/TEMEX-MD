import {
  searchAppleMusic,
  searchSpotify,
  searchAllMusic,
  identifyAudio,
  recognitionStatus,
  lyricsLink,
  deepLinks,
  fmtDuration
} from '../lib/music.js';
import { sciFiCard, DEV_SIGNATURE } from '../lib/style.js';

const MAX_AUDIO_BYTES = 12 * 1024 * 1024;

/** Per-chat last search, so numbered picks work without re-searching. */
function stateStore() {
  if (!globalThis.__texmexMusicState) globalThis.__texmexMusicState = new Map();
  return globalThis.__texmexMusicState;
}

function fmtTrackLine(t, i) {
  return (
    `${i}. *${t.title}* — ${t.artist}\n` +
    `    ${t.duration || fmtDuration(t.durationSec)}` +
    `${t.album ? ` · ${t.album}` : ''}` +
    `${t.via ? `  _(${t.source} · ${t.via})_` : `  _(${t.source})_`}`
  );
}

function trackCard(t, extra = []) {
  const dl = deepLinks(t);
  return sciFiCard('TRACK FOUND 🎵', [
    `🎵 *${t.title}*`,
    `👤 ${t.artist}`,
    t.album ? `💿 ${t.album}` : '',
    `⏱ ${t.duration || fmtDuration(t.durationSec)}${t.year ? ` · ${t.year}` : ''}`,
    t.genre ? `🎼 ${t.genre}` : '',
    '',
    ...extra,
    '*Listen*',
    `▸ Spotify  ${dl.spotify}`,
    `▸ Apple    ${dl.apple}`,
    `▸ YouTube  ${dl.youtube}`,
    '',
    `*Lyrics*  ${lyricsLink(t.title, t.artist)}`
  ].filter(Boolean));
}

export default [
  {
    name: 'spotify',
    aliases: ['deezer', 'musicsearch'],
    category: 'media',
    description: 'Search music on Spotify catalogue — track, artist, preview link.',

    async execute({ sock, m, args, prefix }) {
      const query = args.join(' ').trim();
      if (!query) {
        await m.reply(
          sciFiCard('SPOTIFY SEARCH 🎵', [
            `Search a track, artist or album.`,
            '',
            `*Usage*`,
            `  ${prefix}spotify blinding lights`,
            `  ${prefix}spotify daft punk`,
            '',
            `_Catalogue read via Deezer's public API. Spotify's own Web API needs`,
            `a client secret, and their anonymous token is blocked from servers —`,
            `so this returns real metadata + a 30s preview instead of failing._`
          ])
        );
        return;
      }

      await m.reply(`🔎 Searching Spotify catalogue for *${query}*…`);

      let results;
      try {
        results = await searchSpotify(query, 6);
      } catch (e) {
        await m.reply(`⚠️ Search failed: ${e.message}`);
        return;
      }

      if (!results.length) {
        await m.reply(`🔍 Nothing found for *${query}*. Try the artist name.`);
        return;
      }

      stateStore().set(m.chat, { results, at: Date.now(), source: 'spotify' });

      const lines = [`🎵 *${query}*`, ''];
      results.forEach((t, i) => lines.push(fmtTrackLine(t, i + 1)));
      lines.push('', `Pick one: *${prefix}track 1*`, `_Spotify catalogue via Deezer · 30s previews_`);

      await m.reply(sciFiCard('SPOTIFY SEARCH 🎵', lines));
    }
  },

  {
    name: 'apple',
    aliases: ['applemusic', 'itunes', 'am'],
    category: 'media',
    description: 'Search Apple Music — track, artist, artwork, 30s preview.',

    async execute({ sock, m, args, prefix }) {
      const query = args.join(' ').trim();
      if (!query) {
        await m.reply(
          sciFiCard('APPLE MUSIC 🎵', [
            `Search the Apple Music catalogue.`,
            '',
            `*Usage*`,
            `  ${prefix}apple daft punk`,
            `  ${prefix}apple starboy`,
            '',
            `_Apple's own public search endpoint — no key, no login._`
          ])
        );
        return;
      }

      await m.reply(`🔎 Searching Apple Music for *${query}*…`);

      let results;
      try {
        results = await searchAppleMusic(query, 6);
      } catch (e) {
        await m.reply(`⚠️ Search failed: ${e.message}`);
        return;
      }

      if (!results.length) {
        await m.reply(`🔍 Nothing found for *${query}*.`);
        return;
      }

      stateStore().set(m.chat, { results, at: Date.now(), source: 'apple' });

      const lines = [`🍎 *${query}*`, ''];
      results.forEach((t, i) => lines.push(fmtTrackLine(t, i + 1)));
      lines.push('', `Pick one: *${prefix}track 1*`);

      await m.reply(sciFiCard('APPLE MUSIC 🎵', lines));
    }
  },

  {
    name: 'track',
    aliases: ['song', 'musicinfo', 'songinfo'],
    category: 'media',
    description: 'Full card for a track — artwork, preview, Spotify/Apple/YouTube links.',

    async execute({ sock, m, args, prefix }) {
      const st = stateStore().get(m.chat);
      const n = Number.parseInt(args[0], 10);

      if (!st?.results?.length) {
        await m.reply(
          `⚠️ Search first: *${prefix}spotify <song>* or *${prefix}apple <song>*`
        );
        return;
      }
      if (!Number.isFinite(n) || n < 1 || n > st.results.length) {
        await m.reply(`⚠️ Pick between 1 and ${st.results.length}.`);
        return;
      }

      const t = st.results[n - 1];
      const caption = trackCard(t);

      // Try to send the artwork as a real image, fall back to text
      if (t.artwork) {
        try {
          const res = await fetch(t.artwork);
          if (res.ok) {
            const buf = Buffer.from(await res.arrayBuffer());
            if (buf.length > 2000) {
              await sock.sendMessage(
                m.chat,
                { image: buf, caption },
                { quoted: m.raw }
              );
              return;
            }
          }
        } catch {
          // fall through to text
        }
      }

      await m.reply(caption);
    }
  },

  {
    name: 'shazam',
    aliases: ['identify', 'whatsong', 'recognize'],
    category: 'media',
    description: 'Identify a song from a voice note or audio file sent in chat.',

    async execute({ sock, m, args, prefix }) {
      const status = recognitionStatus();

      // ── Reply-to-audio path: the user replied to a voice note with .shazam ──
      // The audio lives on the quoted message, so download it from there.
      const quotedType = m.quoted?.mtype || m.quoted?.message?.audioMessage ? 'audio' : '';
      const hasQuotedAudio =
        Boolean(m.quoted?.mtype && /audio|voice/i.test(m.quoted.mtype)) ||
        Boolean(m.quoted?.message?.audioMessage) ||
        Boolean(m.msg?.contextInfo?.quotedMessage?.audioMessage);

      if (hasQuotedAudio) {
        const { recognizeFromMessage } = await import('./music_lookup.js');
        let buf = null;
        let mime = 'audio/ogg';
        try {
          buf = await m.quoted?.download?.();
          mime =
            m.quoted?.content?.mimetype ||
            m.msg?.contextInfo?.quotedMessage?.audioMessage?.mimetype ||
            'audio/ogg';
        } catch (e) {
          await m.reply(`⚠️ Could not read the quoted audio: ${e.message}`);
          return;
        }
        await recognizeFromMessage(sock, m, buf, mime);
        return;
      }

      // Allow direct text search as a fallback — "shazam <lyrics>" style
      const textQuery = args.join(' ').trim();
      if (textQuery) {
        await m.reply(`🔎 Searching both catalogues for *${textQuery}*…`);
        let merged;
        try {
          ({ merged } = await searchAllMusic(textQuery, 4));
        } catch (e) {
          await m.reply(`⚠️ Search failed: ${e.message}`);
          return;
        }
        if (!merged.length) {
          await m.reply(`🔍 Nothing matched *${textQuery}*.`);
          return;
        }
        stateStore().set(m.chat, { results: merged, at: Date.now(), source: 'mixed' });
        const lines = [`🎵 *${textQuery}*`, ''];
        merged.forEach((t, i) => lines.push(fmtTrackLine(t, i + 1)));
        lines.push('', `Pick one: *${prefix}track 1*`);
        await m.reply(sciFiCard('SONG SEARCH 🎵', lines));
        return;
      }

      // No text → explain how audio identification works
      const lines = [
        `🎧 *Identify a song*`,
        '',
        status.enabled
          ? `Recognition is **live** via *${status.provider}*.\nSend a voice note or audio file and reply to it with *${prefix}shazam*.`
          : `Recognition is **not configured** on this instance.`,
        '',
        '*How it works*',
        `1. Send or forward a voice note / audio clip`,
        `2. Reply to it with  ${prefix}shazam`,
        `3. The bot fingerprints the clip and names the track`,
        '',
        status.enabled
          ? ''
          : '*To enable it*\nAdd `AUDD_API_KEY=` to your `.env` (audd.io does 10 free lookups/day), or the three `ACRCLOUD_*` keys.\n\n_Shazam\'s own service needs an Apple-signed device token and is Cloudflare-guarded, so it cannot be called directly from a bot — AudD and ACRCloud are the supported routes._',
        '',
        `You can also search by name right now:`,
        `  ${prefix}shazam blinding lights`
      ].filter(Boolean);

      await m.reply(sciFiCard('SHAZAM 🎧', lines));
    }
  }
];

/**
 * Audio auto-recognition.
 * The handler calls this when a voice note or audio file arrives and the user
 * has replied to it with `.shazam`, OR when the chat has recognition armed.
 */
export async function recognizeFromMessage(sock, m, buffer, mimeType = 'audio/ogg') {
  if (!buffer?.length) {
    await m.reply('⚠️ No audio found in that message.');
    return null;
  }
  if (buffer.length > MAX_AUDIO_BYTES) {
    await m.reply('⚠️ That clip is too large — send 12 MB or less.');
    return null;
  }

  const status = recognitionStatus();
  if (!status.enabled) {
    await m.reply(
      sciFiCard('SHAZAM 🎧', [
        'Audio recognition is *not configured* on this instance.',
        '',
        'Add `AUDD_API_KEY=` to `.env` (10 free lookups/day)',
        'or the three `ACRCLOUD_*` keys, then restart.',
        '',
        `Meanwhile you can search by name:  ${'.'}shazam <song>`
      ])
    );
    return null;
  }

  await m.reply(`🎧 Listening… identifying that clip via *${status.provider}*`);

  const res = await identifyAudio(buffer, { filename: 'clip.ogg', mimeType });

  if (!res.ok) {
    await m.reply(
      res.reason === 'no_match'
        ? `🔇 No match. Try a longer clip with a clear vocal or hook.`
        : `⚠️ Identification failed: ${res.message}`
    );
    return null;
  }

  const track = {
    title: res.title,
    artist: res.artist,
    album: res.album,
    durationSec: 0,
    duration: '',
    source: res.provider,
    previewUrl: '',
    artwork: res.artwork || ''
  };

  const dl = deepLinks(track);
  await m.reply(
    sciFiCard('SHAZAM MATCH 🎧', [
      `🎵 *${res.title}*`,
      `👤 ${res.artist}`,
      res.album ? `💿 ${res.album}` : '',
      res.releaseDate ? `📅 ${res.releaseDate}` : '',
      `🔍 _identified by ${res.provider}_`,
      '',
      '*Listen*',
      `▸ Spotify  ${res.spotify || dl.spotify}`,
      `▸ Apple    ${res.appleMusic || dl.apple}`,
      `▸ YouTube  ${dl.youtube}`,
      '',
      `*Lyrics*  ${lyricsLink(res.title, res.artist)}`
    ].filter(Boolean))
  );

  return res;
}
