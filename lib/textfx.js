/**
 * TEXMEX-MD — HYPER TEXT ANIMATOR
 * ---------------------------------------------------------------------------
 * Turns a plain string into an HD animated video, then hands it to WhatsApp as
 * a DM, a group message, or a Status post.
 *
 * PIPELINE
 *   1. Render every frame as SVG → PNG with sharp (gradients, glow, stroke)
 *   2. Stitch the frame sequence with the bundled ffmpeg binary
 *
 * WHY NOT ffmpeg's drawtext
 *   The static ffmpeg build ships without libfreetype/libfontconfig, so
 *   `drawtext` is not compiled in. Rendering type in SVG sidesteps that
 *   entirely and gives us gradients and glow the filter could not do anyway.
 *
 * PRESETS
 *   neon       · scan-in with green glow, typewriter reveal
 *   glitch     · chromatic split, hard jitter
 *   chrome     · slow metallic sweep across the letters
 *   fire       · orange→red gradient, rising pulse
 *   frost      · cool blue, soft bloom
 *   gold       · warm cream, Nothi-style editorial
 *   rainbow    · hue-cycling gradient
 */

import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const WORK = path.join(os.tmpdir(), 'texmex-textfx');

// ── presets ────────────────────────────────────────────────────────────────
export const PRESETS = {
  neon: {
    label: 'Neon Pulse',
    emoji: '🟢',
    bg: ['#050807', '#0C0C0B'],
    from: '#00FF9D',
    to: '#00D4FF',
    glow: '#00FF9D',
    style: 'typewriter'
  },
  glitch: {
    label: 'Glitch',
    emoji: '🔴',
    bg: ['#0B0508', '#0C0C0B'],
    from: '#FF2E63',
    to: '#08D9D6',
    glow: '#FF2E63',
    style: 'glitch'
  },
  chrome: {
    label: 'Chrome Sweep',
    emoji: '⚪',
    bg: ['#0A0A0C', '#121216'],
    from: '#FFFFFF',
    to: '#8A93A6',
    glow: '#DCE3F0',
    style: 'sweep'
  },
  fire: {
    label: 'Inferno',
    emoji: '🔥',
    bg: ['#0A0402', '#14060A'],
    from: '#FFD166',
    to: '#FF3D00',
    glow: '#FF6B00',
    style: 'rise'
  },
  frost: {
    label: 'Frost',
    emoji: '🩵',
    bg: ['#04080D', '#0A121C'],
    from: '#BFE9FF',
    to: '#4FA3F7',
    glow: '#7FD4FF',
    style: 'bloom'
  },
  gold: {
    label: 'Nothi Gold',
    emoji: '🤍',
    bg: ['#0C0C0B', '#141413'],
    from: '#F4ECDB',
    to: '#C9BFA6',
    glow: '#E9DFC9',
    style: 'editorial'
  },
  rainbow: {
    label: 'Rainbow',
    emoji: '🌈',
    bg: ['#08050C', '#100A18'],
    from: '#FF5F6D',
    to: '#36D1DC',
    glow: '#B06AB3',
    style: 'rainbow'
  }
};

export const PRESET_NAMES = Object.keys(PRESETS);

// ── ffmpeg / sharp resolution ──────────────────────────────────────────────
let ffmpegPath = null;
async function getFfmpeg() {
  if (ffmpegPath) return ffmpegPath;
  if (process.env.FFMPEG_PATH && fs.existsSync(process.env.FFMPEG_PATH)) {
    ffmpegPath = process.env.FFMPEG_PATH;
    return ffmpegPath;
  }
  try {
    const mod = await import('ffmpeg-static');
    const p = mod.default || mod;
    if (p && fs.existsSync(p)) {
      ffmpegPath = p;
      return p;
    }
  } catch {}
  for (const c of ['ffmpeg', '/usr/bin/ffmpeg']) {
    try {
      await execFileAsync(c, ['-version'], { timeout: 4000 });
      ffmpegPath = c;
      return c;
    } catch {}
  }
  return null;
}

async function getSharp() {
  const mod = await import('sharp');
  return mod.default || mod;
}

// ── helpers ────────────────────────────────────────────────────────────────
const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

/** Break a long string into lines that fit the frame width. */
function wrap(text, maxChars) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= maxChars) cur += ' ' + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 5);
}

/**
 * Build the SVG for one frame.
 * @param {object} o
 */
function frameSvg(o) {
  const {
    lines,
    preset,
    w,
    h,
    t, // 0..1 progress
    style,
    fontSize,
    visibleChars,
    glitchOffset,
    sweepX,
    hue
  } = o;

  const p = PRESETS[preset] || PRESETS.neon;
  const totalChars = lines.join('').length || 1;

  // typewriter slicing
  const sliceLines = (n) => {
    let left = n;
    return lines.map((l) => {
      if (left <= 0) return '';
      if (left >= l.length) {
        left -= l.length;
        return l;
      }
      const part = l.slice(0, left);
      left = 0;
      return part;
    });
  };

  const shown = style === 'typewriter' ? sliceLines(visibleChars) : lines;

  const lineH = fontSize * 1.22;
  const blockH = lineH * shown.length;
  const startY = (h - blockH) / 2 + fontSize;
  const font = 'DejaVu Sans';

  const gradId = `g${Math.round(hue)}`;

  const gradFrom = style === 'rainbow'
    ? `hsl(${Math.round(hue) % 360},95%,68%)`
    : p.from;
  const gradTo = style === 'rainbow'
    ? `hsl(${(Math.round(hue) + 70) % 360},95%,62%)`
    : p.to;

  // sweep highlight
  const sweepDef =
    style === 'sweep'
      ? `<linearGradient id="sw" x1="0" y1="0" x2="1" y2="0">
           <stop offset="0%" stop-color="${p.from}" stop-opacity="1"/>
           <stop offset="${Math.max(0, sweepX - 8)}%" stop-color="${p.from}" stop-opacity="1"/>
           <stop offset="${sweepX}%" stop-color="#FFFFFF" stop-opacity="1"/>
           <stop offset="${Math.min(100, sweepX + 8)}%" stop-color="${p.to}" stop-opacity="1"/>
           <stop offset="100%" stop-color="${p.to}" stop-opacity="1"/>
         </linearGradient>`
      : '';

  // glow grows then settles
  const glowAmt = style === 'bloom'
    ? 8 + Math.sin(t * Math.PI * 2) * 6
    : style === 'rise'
      ? 4 + t * 10
      : 6;

  const textEls = shown
    .map((line, i) => {
      if (!line) return '';
      const y = startY + i * lineH;
      const x = w / 2 + (style === 'glitch' ? glitchOffset * (i % 2 ? -1 : 1) : 0);
      const fill = style === 'sweep' ? 'url(#sw)' : `url(#${gradId})`;

      const base = `font-family="${font}" font-weight="bold" font-size="${fontSize}"
                    text-anchor="middle" x="${x}" y="${y}" fill="${fill}"
                    letter-spacing="${Math.round(fontSize * 0.01)}"`;

      // chromatic split for glitch
      if (style === 'glitch') {
        // `base` already carries a fill — override it via a wrapper instead of
        // repeating the attribute, which is invalid SVG.
        const noFill = base.replace(/\s*fill="[^"]*"/, '');
        return `
          <text ${noFill} opacity="0.55" fill="#FF2E63" transform="translate(${-glitchOffset * 1.6},0)">${esc(line)}</text>
          <text ${noFill} opacity="0.55" fill="#08D9D6" transform="translate(${glitchOffset * 1.6},0)">${esc(line)}</text>
          <text ${base}>${esc(line)}</text>`;
      }

      return `<text ${base}>${esc(line)}</text>`;
    })
    .join('\n');

  // subtle animated scanlines
  const scan =
    style === 'editorial'
      ? ''
      : `<rect width="${w}" height="${h}" fill="url(#scan)" opacity="0.028"/>`;

  // vignette
  const vig = `<rect width="${w}" height="${h}" fill="url(#vig)"/>`;

  // progress underline
  const barW = Math.max(0, Math.min(1, t)) * w * 0.6;
  const bar = `<rect x="${(w - barW) / 2}" y="${h * 0.86}" width="${barW}" height="3"
                    rx="2" fill="${p.glow}" opacity="0.75"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
  <defs>
    <linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${gradFrom}"/>
      <stop offset="100%" stop-color="${gradTo}"/>
    </linearGradient>
    ${sweepDef}
    <radialGradient id="vig" cx="50%" cy="50%" r="72%">
      <stop offset="55%" stop-color="#000000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.55"/>
    </radialGradient>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${p.bg[0]}"/>
      <stop offset="100%" stop-color="${p.bg[1]}"/>
    </linearGradient>
    <pattern id="scan" width="4" height="4" patternUnits="userSpaceOnUse">
      <rect width="4" height="1" fill="#FFFFFF"/>
    </pattern>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="${glowAmt}" result="b"/>
      <feMerge>
        <feMergeNode in="b"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>

  <rect width="${w}" height="${h}" fill="url(#bg)"/>
  <g filter="url(#glow)">${textEls}</g>
  ${scan}
  ${vig}
  ${bar}
</svg>`;
}

// ── public API ─────────────────────────────────────────────────────────────
/**
 * Render an animated text clip.
 *
 * @param {string} text
 * @param {object} opts
 * @param {string} [opts.preset='neon']
 * @param {'landscape'|'square'|'portrait'|'status'} [opts.size='status']
 * @param {number} [opts.seconds=4]
 * @param {number} [opts.fps=24]
 * @returns {Promise<{file:string, bytes:number, width:number, height:number, preset:string}>}
 */
export async function renderAnimatedText(text, opts = {}) {
  const clean = String(text || '').trim();
  if (!clean) throw new Error('Nothing to render — give me some text.');
  if (clean.length > 220) throw new Error('Keep it under 220 characters so it stays readable.');

  const preset = PRESETS[opts.preset] ? opts.preset : 'neon';
  const p = PRESETS[preset];

  const sizes = {
    landscape: [1280, 720],
    square: [1080, 1080],
    portrait: [1080, 1920],
    status: [1080, 1920]
  };
  const [w, h] = sizes[opts.size] || sizes.status;

  const seconds = Math.min(Math.max(Number(opts.seconds) || 4, 2), 12);
  const fps = Math.min(Math.max(Number(opts.fps) || 24, 12), 30);
  const totalFrames = Math.round(seconds * fps);

  // Type sizing: fit the widest line to ~82% of the frame
  const maxChars = Math.max(8, Math.round((w * 0.82) / (h * 0.115)));
  const lines = wrap(clean, maxChars);
  const longest = Math.max(...lines.map((l) => l.length), 1);
  const fontSize = Math.floor(Math.min((w * 0.86) / (longest * 0.62), h * 0.13));
  const totalChars = lines.join('').length;

  const ff = await getFfmpeg();
  if (!ff) throw new Error('ffmpeg is not available on this server.');
  const sharp = await getSharp();

  const uid = `fx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const dir = path.join(WORK, uid);
  await fsp.mkdir(dir, { recursive: true });

  try {
    // ── 1. render frames ───────────────────────────────────────────────────
    for (let i = 0; i < totalFrames; i++) {
      const t = totalFrames > 1 ? i / (totalFrames - 1) : 1;

      // intro hold: full text visible for the last 60% of the clip
      const revealT = Math.min(1, t / 0.4);
      const visibleChars = Math.ceil(revealT * totalChars);

      const glitchOffset =
        p.style === 'glitch' && Math.random() < 0.35 ? (Math.random() - 0.5) * fontSize * 0.16 : 0;

      const svg = frameSvg({
        lines,
        preset,
        w,
        h,
        t,
        style: p.style,
        fontSize,
        visibleChars,
        glitchOffset,
        sweepX: (t * 140) - 20,
        hue: t * 260
      });

      const png = await sharp(Buffer.from(svg)).png({ compressionLevel: 3 }).toBuffer();
      await fsp.writeFile(path.join(dir, `f${String(i).padStart(4, '0')}.png`), png);
    }

    // ── 2. encode ──────────────────────────────────────────────────────────
    const out = path.join(WORK, `${uid}.mp4`);
    const args = [
      '-hide_banner',
      '-loglevel', 'error',
      '-y',
      '-framerate', String(fps),
      '-i', path.join(dir, 'f%04d.png'),
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', '20',
      '-pix_fmt', 'yuv420p',
      // even dimensions are required by yuv420p
      '-vf', `scale=${w - (w % 2)}:${h - (h % 2)}`,
      '-movflags', '+faststart',
      out
    ];

    await execFileAsync(ff, args, { timeout: 180000, maxBuffer: 16 * 1024 * 1024 });

    const stat = await fsp.stat(out);
    if (!stat.size) throw new Error('Encoding produced an empty file.');

    return { file: out, bytes: stat.size, width: w, height: h, preset, seconds };
  } finally {
    // frames are large — always clean up
    fsp.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

/** Delete a rendered clip. */
export async function cleanup(file) {
  if (!file) return;
  try {
    await fsp.unlink(file);
  } catch {}
}

/** Human size. */
export const fmtBytes = (n) =>
  n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

export const isAvailable = async () => !!(await getFfmpeg());
