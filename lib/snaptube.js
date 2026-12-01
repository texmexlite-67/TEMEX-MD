/**
 * TEXMEX-MD — SNAPTUBE-STYLE DOWNLOAD ENGINE
 * ---------------------------------------------------------------------------
 * Two-stage pipeline that survives YouTube's current bot enforcement:
 *
 *   SEARCH  → InnerTube ANDROID_VR client (returns compactVideoRenderer rows)
 *   FETCH   → bundled standalone yt-dlp binary (default client)
 *
 * WHY THIS SHAPE
 *   · yt-search crashes on YouTube's new `lockupViewModel` layout — it calls
 *     .trim() on an object and the exception kills the whole result set. The
 *     InnerTube search used here reads the same data without that bug.
 *   · Every InnerTube *player* call now answers LOGIN_REQUIRED to datacenter
 *     IPs (the PO Token wall). yt-dlp keeps pace with that and, with its
 *     default client, still hands back a working googlevideo URL.
 *   · yt-dlp is resolved to a bundled PyInstaller binary so no python3 is
 *     needed on slim images.
 *
 * Zero npm dependencies — node:https + a child process.
 */

import https from 'node:https';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

// ── InnerTube (search only) ────────────────────────────────────────────────
const INNERTUBE_KEY = 'AIzaSyA8eiZmM1FaDVjRy-df2KTyQ_vz_yYM39w';
const UA_VR = 'com.google.android.apps.youtube.vr.oculus/1.62.27 (Linux; U; Android 12; GB) gzip';

const VR_CONTEXT = {
  client: {
    clientName: 'ANDROID_VR',
    clientVersion: '1.62.27',
    androidSdkVersion: 32,
    osName: 'Android',
    osVersion: '12',
    deviceMake: 'Oculus',
    deviceModel: 'Quest 3',
    hl: 'en',
    gl: 'US'
  }
};

const NET_TIMEOUT = 20000;

function innertubeSearch(query) {
  const body = JSON.stringify({ context: VR_CONTEXT, query });
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: 'www.youtube.com',
        path: `/youtubei/v1/search?key=${INNERTUBE_KEY}`,
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'content-length': Buffer.byteLength(body),
          'user-agent': UA_VR,
          'accept-language': 'en-US,en;q=0.9'
        },
        timeout: NET_TIMEOUT
      },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          try {
            resolve(JSON.parse(data));
          } catch {
            reject(new Error('YouTube search returned an unreadable response.'));
          }
        });
      }
    );
    req.on('timeout', () => req.destroy(new Error('YouTube search timed out.')));
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

const runsText = (n) => n?.runs?.map((r) => r.text).join('') || n?.simpleText || '';

function durationToSeconds(txt) {
  if (!txt) return 0;
  return String(txt)
    .split(':')
    .map((n) => parseInt(n, 10) || 0)
    .reduce((a, n) => a * 60 + n, 0);
}

/**
 * Search YouTube. Livestreams are filtered out of the numbered picker because
 * they have no fixed byte range and can never be downloaded.
 */
export async function searchYouTube(query, limit = 12) {
  const q = String(query || '').trim();
  if (!q) return [];

  const data = await innertubeSearch(q);
  const out = [];
  const seen = new Set();

  const walk = (node) => {
    if (!node || typeof node !== 'object') return;

    const v = node.compactVideoRenderer || node.videoRenderer;
    if (v?.videoId && !seen.has(v.videoId)) {
      seen.add(v.videoId);
      const title = runsText(v.title).trim();
      const durText = v.lengthText?.simpleText || runsText(v.lengthText) || '';
      const live = /LIVE/i.test(durText) || JSON.stringify(v.badges || []).includes('LIVE');

      if (title && !live) {
        out.push({
          id: v.videoId,
          title,
          duration: durText,
          seconds: durationToSeconds(durText),
          author: runsText(v.shortBylineText).trim(),
          thumb: (v.thumbnail?.thumbnails || []).slice(-1)[0]?.url || '',
          url: `https://www.youtube.com/watch?v=${v.videoId}`
        });
      }
    }
    for (const k in node) walk(node[k]);
  };

  walk(data);
  return out.slice(0, limit);
}

// ── yt-dlp binary resolution ───────────────────────────────────────────────
let cachedBinary = null;
let binaryPromise = null;

const MIN_BINARY_BYTES = 5_000_000;

/** Find or bootstrap a standalone yt-dlp executable. */
export async function getYtDlp() {
  if (cachedBinary && fs.existsSync(cachedBinary)) return cachedBinary;
  if (binaryPromise) return binaryPromise;

  binaryPromise = (async () => {
    // 1. explicit override
    if (process.env.YT_DLP_PATH && fs.existsSync(process.env.YT_DLP_PATH)) {
      cachedBinary = process.env.YT_DLP_PATH;
      return cachedBinary;
    }

    // 2. system binary
    for (const candidate of ['yt-dlp', 'youtube-dl']) {
      try {
        await execFileAsync(candidate, ['--version'], { timeout: 4000 });
        cachedBinary = candidate;
        return cachedBinary;
      } catch {}
    }

    // 3. bundled / previously downloaded standalone binary
    const arch = os.arch() === 'arm64' ? 'yt-dlp_linux_aarch64' : 'yt-dlp_linux';
    const dirs = [
      path.resolve(process.cwd(), '.cache', 'bin'),
      path.resolve(process.cwd(), 'bin'),
      path.resolve(process.cwd(), 'vendor')
    ];

    for (const d of dirs) {
      const p = path.join(d, arch);
      if (fs.existsSync(p) && fs.statSync(p).size > MIN_BINARY_BYTES) {
        try {
          fs.chmodSync(p, 0o755);
          await execFileAsync(p, ['--version'], { timeout: 8000 });
          cachedBinary = p;
          return p;
        } catch {}
      }
    }

    // 4. download it (no python3 needed)
    if (os.platform() !== 'linux') return null;

    const cacheBin = path.resolve(process.cwd(), '.cache', 'bin');
    await fsp.mkdir(cacheBin, { recursive: true });
    const dest = path.join(cacheBin, arch);
    const url = `https://github.com/yt-dlp/yt-dlp/releases/latest/download/${arch}`;

    try {
      const { default: axios } = await import('axios');
      const resp = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 120000,
        maxContentLength: 200 * 1024 * 1024
      });
      await fsp.writeFile(dest, Buffer.from(resp.data), { mode: 0o755 });
      fs.chmodSync(dest, 0o755);
      cachedBinary = dest;
      return dest;
    } catch {
      return null;
    }
  })();

  try {
    return await binaryPromise;
  } finally {
    binaryPromise = null;
  }
}

// ── download ───────────────────────────────────────────────────────────────
const WORK_DIR = path.join(os.tmpdir(), 'texmex-md-dl');

/**
 * Download audio for a YouTube URL/id.
 * @returns {Promise<{file:string, title:string, ext:string, bytes:number, seconds:number}>}
 */
export async function downloadAudio(input, { maxBytes = 100 * 1024 * 1024 } = {}) {
  const bin = await getYtDlp();
  if (!bin) {
    throw new Error(
      'No download engine available. Set YT_DLP_PATH or let the bot fetch its bundled yt-dlp binary.'
    );
  }

  await fsp.mkdir(WORK_DIR, { recursive: true });
  const stamp = `a-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const template = path.join(WORK_DIR, `${stamp}.%(ext)s`);

  const args = [
    '--no-warnings',
    '--no-playlist',
    '--no-part',
    '--no-mtime',
    '--geo-bypass',
    '--socket-timeout', '25',
    '--retries', '3',
    '--fragment-retries', '5',
    // Prefer opus/webm audio; fall back to m4a then anything
    '-f', 'bestaudio[ext=webm]/bestaudio[ext=m4a]/bestaudio/best',
    '-o', template,
    input
  ];

  let stdout = '';
  try {
    ({ stdout } = await execFileAsync(bin, args, {
      timeout: 240000,
      maxBuffer: 32 * 1024 * 1024
    }));
  } catch (e) {
    await sweep(stamp);
    throw new Error(shortError(e, 'Audio download failed'));
  }

  const file = await findProduced(stamp);
  if (!file) throw new Error('The download finished but produced no audio file.');

  const stat = await fsp.stat(file);
  if (maxBytes && stat.size > maxBytes) {
    await fsp.unlink(file).catch(() => {});
    throw new Error(`Track is too large (${(stat.size / 1048576).toFixed(1)} MB).`);
  }

  return {
    file,
    ext: path.extname(file).slice(1),
    bytes: stat.size,
    title: extractField(stdout, 'title') || 'audio'
  };
}

/**
 * Download video for a YouTube URL/id.
 * @returns {Promise<{file:string, ext:string, bytes:number, title:string, quality:string}>}
 */
export async function downloadVideo(input, { maxHeight = 480, maxBytes = 200 * 1024 * 1024 } = {}) {
  const bin = await getYtDlp();
  if (!bin) throw new Error('No download engine available.');

  await fsp.mkdir(WORK_DIR, { recursive: true });
  const stamp = `v-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const template = path.join(WORK_DIR, `${stamp}.%(ext)s`);

  const h = Math.min(Math.max(parseInt(maxHeight, 10) || 480, 144), 1080);

  const args = [
    '--no-warnings',
    '--no-playlist',
    '--no-part',
    '--no-mtime',
    '--geo-bypass',
    '--socket-timeout', '25',
    '--retries', '3',
    // Prefer a progressive mp4 (already has audio muxed in) to avoid needing ffmpeg
    '-f',
    `b[ext=mp4][height<=${h}]/b[height<=${h}]/bv*[height<=${h}]+ba/best[height<=${h}]`,
    '-o', template,
    input
  ];

  try {
    await execFileAsync(bin, args, { timeout: 300000, maxBuffer: 32 * 1024 * 1024 });
  } catch (e) {
    await sweep(stamp);
    throw new Error(shortError(e, 'Video download failed'));
  }

  const file = await findProduced(stamp);
  if (!file) throw new Error('The download finished but produced no video file.');

  const stat = await fsp.stat(file);
  if (maxBytes && stat.size > maxBytes) {
    await fsp.unlink(file).catch(() => {});
    throw new Error(`Video is too large (${(stat.size / 1048576).toFixed(1)} MB).`);
  }

  // yt-dlp may leave separate merged parts; keep the biggest playable file
  return {
    file,
    ext: path.extname(file).slice(1),
    bytes: stat.size,
    title: 'video',
    quality: `${h}p`
  };
}

// ── internals ──────────────────────────────────────────────────────────────
async function findProduced(stamp) {
  const entries = await fsp.readdir(WORK_DIR).catch(() => []);
  const mine = entries.filter((f) => f.startsWith(stamp) && !f.endsWith('.part'));
  if (!mine.length) return null;

  // Prefer a merged/progressive container over loose streams
  const rank = (f) => {
    const ext = path.extname(f).toLowerCase();
    if (['.mp4', '.webm', '.mkv', '.m4a', '.mp3', '.opus', '.ogg'].includes(ext)) return 2;
    return 1;
  };
  let best = null;
  let bestStat = null;
  for (const f of mine) {
    const full = path.join(WORK_DIR, f);
    const st = await fsp.stat(full).catch(() => null);
    if (!st || !st.size) continue;
    if (!best || rank(f) > rank(best) || (rank(f) === rank(best) && st.size > bestStat.size)) {
      best = f;
      bestStat = st;
    }
  }
  return best ? path.join(WORK_DIR, best) : null;
}

async function sweep(stamp) {
  const entries = await fsp.readdir(WORK_DIR).catch(() => []);
  await Promise.all(
    entries
      .filter((f) => f.startsWith(stamp))
      .map((f) => fsp.unlink(path.join(WORK_DIR, f)).catch(() => {}))
  );
}

function shortError(err, fallback) {
  const raw = String(err?.stderr || err?.stdout || err?.message || '');
  if (/Sign in to confirm|confirm you're not a bot/i.test(raw))
    return 'YouTube asked for a bot check on this server. Try again in a minute.';
  if (/Private video/i.test(raw)) return 'That video is private.';
  if (/Video unavailable/i.test(raw)) return 'That video is unavailable in this region.';
  if (/age/i.test(raw) && /restrict/i.test(raw)) return 'That video is age-restricted.';
  if (/timed? ?out|ETIMEDOUT/i.test(raw)) return 'The download timed out.';
  const line = raw.split('\n').find((l) => /ERROR|error/.test(l));
  return (line || raw.split('\n').filter(Boolean).slice(-1)[0] || fallback).replace(/^ERROR:\s*/, '').slice(0, 180);
}

const extractField = (txt, key) => (String(txt).match(new RegExp(`${key}:\\s*(.+)`)) || [])[1]?.trim();

// ── utilities ──────────────────────────────────────────────────────────────
export function extractVideoId(input = '') {
  const s = String(input).trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  for (const re of [
    /(?:youtube\.com\/watch\?(?:.*&)?v=)([A-Za-z0-9_-]{11})/,
    /(?:youtu\.be\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/live\/)([A-Za-z0-9_-]{11})/
  ]) {
    const m = s.match(re);
    if (m) return m[1];
  }
  return null;
}

export const isYouTubeUrl = (s = '') => !!extractVideoId(s);

/** Delete a temp file quietly. */
export async function cleanup(file) {
  if (!file) return;
  try {
    await fsp.unlink(file);
  } catch {}
}

/** Human-readable size. */
export const fmtBytes = (n) =>
  n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

/** Warm the binary in the background so the first .music call is fast. */
export function prewarm() {
  getYtDlp().catch(() => {});
}
