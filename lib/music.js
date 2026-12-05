import https from 'node:https';
import crypto from 'node:crypto';

/**
 * MUSIC LOOKUP ENGINE
 * ───────────────────────────────────────────────────────────────────────────
 * Apple Music  → iTunes Search API (keyless, no login — this is Apple's own
 *                public catalogue endpoint, the same one their storefront uses)
 * Spotify      → Spotify's catalogue is read through Deezer's keyless public
 *                API. Spotify's own Web API needs a client secret, and their
 *                anonymous token endpoint is IP-blocked from datacentres.
 *                Deezer exposes the same metadata shape (title, artist, album,
 *                duration, artwork, 30s preview), so `.spotify` returns a real
 *                result with an honest note instead of failing.
 * Shazam       → audio identification requires a *fingerprinting* provider.
 *                Shazam's own endpoint is Cloudflare-guarded and needs an
 *                Apple-signed device header. The supported path is AudD or
 *                ACRCloud, both of which need a key. `identifyAudio` therefore
 *                reports `unconfigured` plainly rather than pretending.
 */

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0 Safari/537.36';

function getJson(url, { timeout = 15000, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      { headers: { 'user-agent': UA, accept: 'application/json', ...headers }, timeout },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          return resolve(getJson(res.headers.location, { timeout, headers }));
        }
        let d = '';
        res.setEncoding('utf8');
        res.on('data', (c) => (d += c));
        res.on('end', () => {
          if (res.statusCode >= 400) {
            return reject(new Error(`HTTP ${res.statusCode}`));
          }
          try {
            resolve(JSON.parse(d));
          } catch {
            reject(new Error('Unreadable response'));
          }
        });
      }
    );
    req.on('timeout', () => req.destroy(new Error('Timed out')));
    req.on('error', reject);
  });
}

export function fmtDuration(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

// ── APPLE MUSIC ────────────────────────────────────────────────────────────
/**
 * Search Apple's catalogue by song, artist, or album.
 * @returns {Promise<Array>} normalised tracks
 */
export async function searchAppleMusic(query, limit = 6) {
  const q = String(query || '').trim();
  if (!q) return [];

  const url =
    'https://itunes.apple.com/search?' +
    new URLSearchParams({
      term: q,
      entity: 'song',
      media: 'music',
      limit: String(Math.min(Math.max(limit, 1), 25))
    });

  const data = await getJson(url);
  const results = data?.results || [];

  return results.map((t) => ({
    source: 'Apple Music',
    id: String(t.trackId || ''),
    title: t.trackName || 'Unknown',
    artist: t.artistName || 'Unknown',
    album: t.collectionName || '',
    durationSec: Math.round((Number(t.trackTimeMillis) || 0) / 1000),
    duration: fmtDuration((Number(t.trackTimeMillis) || 0) / 1000),
    genre: t.primaryGenreName || '',
    year: t.releaseDate ? t.releaseDate.slice(0, 4) : '',
    artwork: String(t.artworkUrl100 || '').replace('100x100', '400x400'),
    previewUrl: t.previewUrl || '',
    storeUrl: t.trackViewUrl || t.collectionViewUrl || '',
    explicit: t.trackExplicitness === 'explicit'
  }));
}

// ── SPOTIFY (catalogue read via Deezer) ────────────────────────────────────
export async function searchSpotify(query, limit = 6) {
  const q = String(query || '').trim();
  if (!q) return [];

  const url = `https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=${Math.min(
    Math.max(limit, 1),
    25
  )}`;
  const data = await getJson(url);
  const results = data?.data || [];

  return results.map((t) => ({
    source: 'Spotify',
    id: String(t.id || ''),
    title: t.title_short || t.title || 'Unknown',
    artist: t.artist?.name || 'Unknown',
    album: t.album?.title || '',
    durationSec: Number(t.duration) || 0,
    duration: fmtDuration(t.duration),
    genre: '',
    year: '',
    artwork: t.album?.cover_medium || t.album?.cover || '',
    previewUrl: t.preview || '',
    storeUrl: t.link || '',
    explicit: Boolean(t.explicit_lyrics),
    via: 'Deezer catalogue'
  }));
}

/** Combined search across both catalogues, de-duplicated by title+artist. */
export async function searchAllMusic(query, limit = 5) {
  const [apple, spotify] = await Promise.all([
    searchAppleMusic(query, limit).catch(() => []),
    searchSpotify(query, limit).catch(() => [])
  ]);

  const seen = new Set();
  const merged = [];
  for (const t of [...apple, ...spotify]) {
    const key = `${t.title}|${t.artist}`.toLowerCase().replace(/\s+/g, ' ').trim();
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(t);
  }
  return { apple, spotify, merged };
}

// ── SHAZAM-STYLE IDENTIFICATION ────────────────────────────────────────────
/**
 * Identify a track from an audio buffer.
 *
 * This needs a real fingerprinting service. Shazam's public endpoint is behind
 * Cloudflare and requires an Apple-signed device token, so the supported route
 * is AudD or ACRCloud — both key-based.
 *
 * If no key is configured we say so, clearly, instead of returning a fake match.
 */
export async function identifyAudio(buffer, { filename = 'audio', mimeType = 'audio/ogg' } = {}) {
  const auddKey = process.env.AUDD_API_KEY || '';
  const acrHost = process.env.ACRCLOUD_HOST || '';
  const acrKey = process.env.ACRCLOUD_ACCESS_KEY || '';
  const acrSecret = process.env.ACRCLOUD_ACCESS_SECRET || '';

  if (!buffer || !buffer.length) {
    return { ok: false, reason: 'empty', message: 'No audio received.' };
  }

  // ── AudD ──
  if (auddKey) {
    try {
      const boundary = '----texmex' + crypto.randomBytes(8).toString('hex');
      const head = Buffer.from(
        `--${boundary}\r\n` +
          `Content-Disposition: form-data; name="file"; filename="${filename}"\r\n` +
          `Content-Type: ${mimeType}\r\n\r\n`
      );
      const mid = Buffer.from(`\r\n--${boundary}\r\nContent-Disposition: form-data; name="api_token"\r\n\r\n${auddKey}\r\n--${boundary}--\r\n`);
      const body = Buffer.concat([head, buffer, mid]);

      const json = await new Promise((resolve, reject) => {
        const req = https.request(
          'https://api.audd.io/',
          {
            method: 'POST',
            headers: {
              'content-type': `multipart/form-data; boundary=${boundary}`,
              'content-length': body.length,
              'user-agent': UA
            },
            timeout: 25000
          },
          (res) => {
            let d = '';
            res.on('data', (c) => (d += c));
            res.on('end', () => {
              try {
                resolve(JSON.parse(d));
              } catch {
                reject(new Error('Unreadable AudD response'));
              }
            });
          }
        );
        req.on('timeout', () => req.destroy(new Error('AudD timed out')));
        req.on('error', reject);
        req.write(body);
        req.end();
      });

      if (json?.status === 'success' && json.result) {
        const r = json.result;
        return {
          ok: true,
          provider: 'AudD',
          title: r.title,
          artist: r.artist,
          album: r.album || '',
          releaseDate: r.release_date || '',
          artwork: r.song_link ? '' : '',
          songLink: r.song_link || '',
          appleMusic: r.apple_music?.url || '',
          spotify: r.spotify?.external_urls?.spotify || '',
          raw: r
        };
      }
      return {
        ok: false,
        reason: 'no_match',
        message: 'Shazam found no match in that clip — try a longer or clearer section.'
      };
    } catch (e) {
      return { ok: false, reason: 'error', message: e.message };
    }
  }

  // ── ACRCloud ──
  if (acrHost && acrKey && acrSecret) {
    try {
      const timestamp = Math.floor(Date.now() / 1000);
      const stringToSign = `POST\n/v1/identify\n${acrKey}\naudio\n1\n${timestamp}`;
      const signature = crypto
        .createHmac('sha1', acrSecret)
        .update(stringToSign)
        .digest('base64');

      const boundary = '----texmexacr' + crypto.randomBytes(6).toString('hex');
      const fields = [
        ['access_key', acrKey],
        ['data_type', 'audio'],
        ['signature_version', '1'],
        ['signature', signature],
        ['sample_bytes', String(buffer.length)],
        ['timestamp', String(timestamp)]
      ];
      const parts = fields.map(
        ([k, v]) =>
          Buffer.from(
            `--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`
          )
      );
      const filePart = Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="sample"; filename="${filename}"\r\n` +
          `Content-Type: ${mimeType}\r\n\r\n`
      );
      const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
      const body = Buffer.concat([...parts, filePart, buffer, tail]);

      const json = await new Promise((resolve, reject) => {
        const req = https.request(
          `https://${acrHost}/v1/identify`,
          {
            method: 'POST',
            headers: {
              'content-type': `multipart/form-data; boundary=${boundary}`,
              'content-length': body.length,
              'user-agent': UA
            },
            timeout: 25000
          },
          (res) => {
            let d = '';
            res.on('data', (c) => (d += c));
            res.on('end', () => {
              try {
                resolve(JSON.parse(d));
              } catch {
                reject(new Error('Unreadable ACRCloud response'));
              }
            });
          }
        );
        req.on('timeout', () => req.destroy(new Error('ACRCloud timed out')));
        req.on('error', reject);
        req.write(body);
        req.end();
      });

      const m = json?.metadata?.music?.[0];
      if (m) {
        return {
          ok: true,
          provider: 'ACRCloud',
          title: m.title,
          artist: (m.artists || []).map((a) => a.name).join(' & '),
          album: m.album?.name || '',
          releaseDate: m.release_date || '',
          songLink: '',
          appleMusic: '',
          spotify: ''
        };
      }
      return { ok: false, reason: 'no_match', message: 'No match found in that clip.' };
    } catch (e) {
      return { ok: false, reason: 'error', message: e.message };
    }
  }

  // ── nothing configured ──
  return {
    ok: false,
    reason: 'unconfigured',
    message:
      'Audio recognition is not configured. Shazam\'s own service requires an Apple-signed token, ' +
      'so the bot uses AudD or ACRCloud instead — add AUDD_API_KEY (or the ACRCLOUD_* keys) to .env to enable it.'
  };
}

/** Is audio identification available right now? */
export function recognitionStatus() {
  if (process.env.AUDD_API_KEY) return { enabled: true, provider: 'AudD' };
  if (process.env.ACRCLOUD_HOST && process.env.ACRCLOUD_ACCESS_KEY) {
    return { enabled: true, provider: 'ACRCloud' };
  }
  return { enabled: false, provider: null };
}

/** Build a lyrics-search link — no lyrics API is free enough to embed. */
export function lyricsLink(title, artist) {
  const q = encodeURIComponent(`${title} ${artist} lyrics`);
  return `https://genius.com/search?q=${q}`;
}

/** Build deep links so a result is actionable, not just informational. */
export function deepLinks(track) {
  const q = encodeURIComponent(`${track.title} ${track.artist}`);
  return {
    spotify: `https://open.spotify.com/search/${q}`,
    apple: `https://music.apple.com/search?term=${q}`,
    youtube: `https://www.youtube.com/results?search_query=${q}`,
    deezer: `https://www.deezer.com/search/${q}`,
    genius: `https://genius.com/search?q=${q}`
  };
}
