/**
 * TEXMEX BOT — mobile control app for the TEXMEX-MD WhatsApp bot.
 *
 * This runs as its OWN PM2 process on its own port, deliberately
 * separate from the bot. If the app were served by the bot itself,
 * pressing STOP would kill the very server hosting the app and you
 * could never press START again.
 *
 * Controls the bot through PM2 (start / stop / restart), so the
 * WhatsApp session on disk is never touched — a restart keeps you
 * logged in.
 */
import express from 'express';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const REPO_ROOT = path.resolve(__dirname, '..');

const APP_PORT = Number(process.env.TEXMEX_BOT_PORT || 20242);
const APP_HOST = process.env.TEXMEX_BOT_HOST || '0.0.0.0';
const BOT_PM2_NAME = process.env.BOT_PM2_NAME || 'texmex-md';
const BOT_HTTP_PORT = Number(process.env.BOT_HTTP_PORT || 20241);
const BOT_ECOSYSTEM = path.join(REPO_ROOT, 'ecosystem.config.cjs');
const PM2_HOME = process.env.PM2_HOME || path.join(os.homedir(), '.pm2');
// Optional shared secret. Unset = open on the LAN (same as the bot's own
// dashboard). Set TEXMEX_BOT_KEY to require it on every mutating call.
const APP_KEY = (process.env.TEXMEX_BOT_KEY || '').trim();

const isWin = process.platform === 'win32';
const PM2_BIN = process.env.PM2_BIN
  || (isWin ? path.join(process.env.APPDATA || '', 'npm', 'pm2.cmd') : 'pm2');

/* ------------------------------------------------------------------ */
/* PM2 plumbing                                                        */
/* ------------------------------------------------------------------ */

function runPm2(args, { timeout = 30000 } = {}) {
  return new Promise((resolve) => {
    const env = { ...process.env, PM2_HOME };
    // .cmd launchers need a shell on Windows.
    execFile(
      PM2_BIN,
      args,
      { env, timeout, windowsHide: true, shell: isWin, maxBuffer: 8 * 1024 * 1024 },
      (err, stdout, stderr) => {
        resolve({
          ok: !err,
          code: err ? (err.code ?? 1) : 0,
          stdout: String(stdout || ''),
          stderr: String(stderr || '')
        });
      }
    );
  });
}

/** Read the PM2 process list and pull out just our bot. */
async function getPm2Bot() {
  const res = await runPm2(['jlist'], { timeout: 20000 });
  if (!res.ok) return { ok: false, error: res.stderr.trim() || 'pm2 jlist failed' };
  try {
    const list = JSON.parse(res.stdout);
    const entry = list.find((p) => p?.name === BOT_PM2_NAME);
    if (!entry) return { ok: true, registered: false };
    const env = entry.pm2_env || {};
    return {
      ok: true,
      registered: true,
      name: entry.name,
      status: env.status || 'unknown',
      restarts: env.restart_time ?? 0,
      uptimeMs: env.pm_uptime ? Date.now() - env.pm_uptime : 0,
      pid: entry.pid || null,
      memoryMb: entry.monit?.memory ? Math.round(entry.monit.memory / 1048576) : null,
      cpuPct: entry.monit?.cpu ?? null,
      created: env.created_at || null,
      version: env.version || null,
      unstableRestarts: env.unstable_restarts ?? 0
    };
  } catch (err) {
    return { ok: false, error: `bad pm2 payload: ${err.message}` };
  }
}

/** Ask the bot itself how it is doing (WhatsApp link, uptime, version). */
async function getBotHealth() {
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 4000);
    const r = await fetch(`http://127.0.0.1:${BOT_HTTP_PORT}/health`, {
      signal: ctl.signal
    });
    clearTimeout(t);
    if (!r.ok) return { reachable: false, httpStatus: r.status };
    const d = await r.json();
    return {
      reachable: true,
      whatsapp: d.whatsappStatus || 'unknown',
      version: d.version || null,
      bot: d.bot || null,
      platform: d.platform || null,
      uptimeSeconds: d.uptimeSeconds ?? null
    };
  } catch {
    return { reachable: false };
  }
}

async function isPortListening(port) {
  if (isWin) {
    const res = await new Promise((resolve) => {
      execFile(
        'netstat',
        ['-ano'],
        { timeout: 15000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 },
        (err, stdout) => resolve({ err, stdout: String(stdout || '') })
      );
    });
    if (res.err) return false;
    return res.stdout
      .split(/\r?\n/)
      .some((line) => line.includes(`:${port}`) && line.includes('LISTENING'));
  }
  return new Promise((resolve) => {
    execFile('sh', ['-c', `netstat -an | grep -E '[:.]${port}[^0-9]' | grep -i listen`], (err, stdout) =>
      resolve(Boolean(stdout && String(stdout).trim()))
    );
  });
}

async function buildStatus() {
  const [pm2Bot, health, listening] = await Promise.all([
    getPm2Bot(),
    getBotHealth(),
    isPortListening(BOT_HTTP_PORT)
  ]);

  return {
    ok: true,
    timestamp: new Date().toISOString(),
    app: {
      name: 'TEXMEX BOT',
      port: APP_PORT,
      host: APP_HOST,
      uptimeSeconds: Math.round(process.uptime()),
      node: process.version,
      keyRequired: Boolean(APP_KEY)
    },
    bot: {
      pm2: pm2Bot,
      listening,
      health,
      // One-glance verdict the UI renders as a badge.
      state: !pm2Bot.ok
        ? 'unknown'
        : !pm2Bot.registered
          ? 'unregistered'
          : pm2Bot.status !== 'online'
            ? 'stopped'
            : listening
              ? (health.whatsapp === 'connected' ? 'connected' : 'starting')
              : 'starting'
    },
    // Handy for the "open on your phone" hint.
    urls: listUrls()
  };
}

/** Every address this machine answers on, so the phone can pick one. */
function listUrls() {
  const out = [];
  const push = (host) => {
    if (host) out.push(`http://${host}:${APP_PORT}`);
  };
  push('127.0.0.1');
  try {
    const ifaces = os.networkInterfaces();
    for (const name of Object.keys(ifaces)) {
      for (const i of ifaces[name] || []) {
        // Node reports family as either 'IPv4' or 4 depending on version,
        // and the address lives on `address` (there is no `ip` field).
        const v4 = i.family === 'IPv4' || i.family === 4;
        if (v4 && !i.internal) push(i.address);
      }
    }
  } catch {
    /* ignore */
  }
  return [...new Set(out)];
}

/* ------------------------------------------------------------------ */
/* Express                                                             */
/* ------------------------------------------------------------------ */

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

// Open CORS so the page also works if it is ever opened from another origin.
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-bot-key');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// Guard only the buttons that change things; status stays readable.
function requireKey(req, res, next) {
  if (!APP_KEY) return next();
  const provided = req.headers['x-bot-key'] || req.query?.key || req.body?.key || '';
  if (provided === APP_KEY) return next();
  return res.status(401).json({ ok: false, error: 'App key required.' });
}

app.get('/api/status', async (req, res) => {
  try {
    res.json(await buildStatus());
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

/**
 * The three controls. Each one shells out to PM2 and then re-reads state
 * so the UI gets a truthful picture rather than an optimistic guess.
 */
app.post('/api/cmd', requireKey, async (req, res) => {
  const action = String(req.body?.action || '').trim().toLowerCase();
  const allowed = ['start', 'stop', 'restart'];
  if (!allowed.includes(action)) {
    return res.status(400).json({ ok: false, error: `action must be one of: ${allowed.join(', ')}` });
  }

  let result;
  if (action === 'restart') {
    // PM2 restart: process bounces, session/ stays on disk, no QR rescan.
    result = await runPm2(['restart', BOT_PM2_NAME]);
    if (!result.ok) {
      // Not registered (fresh machine) — fall back to the ecosystem file.
      result = await runPm2(['startOrReload', BOT_ECOSYSTEM]);
    }
  } else if (action === 'stop') {
    result = await runPm2(['stop', BOT_PM2_NAME]);
  } else {
    // start: works when PM2 knows it but it is stopped.
    result = await runPm2(['start', BOT_PM2_NAME]);
    if (!result.ok) {
      result = await runPm2(['startOrReload', BOT_ECOSYSTEM]);
    }
  }

  if (!result.ok) {
    const detail = (result.stderr || result.stdout).trim().split('\n').slice(-3).join(' ');
    return res.status(500).json({ ok: false, error: detail || `pm2 ${action} failed` });
  }

  // Give PM2 a beat to settle, then report the real state.
  await new Promise((r) => setTimeout(r, 1200));
  const status = await buildStatus();
  res.json({ ok: true, action, ...status });
});

app.use(express.static(PUBLIC_DIR, { maxAge: 0, index: 'index.html' }));

app.get('*', (req, res) => {
  res.status(404).sendFile(path.join(PUBLIC_DIR, '404.html'), (err) => {
    if (err) res.status(404).send('TEXMEX BOT: not found');
  });
});

// Never let a control-server hiccup take the process down.
app.use((err, req, res, next) => {
  console.error('[texmex-bot]', err);
  res.status(500).json({ ok: false, error: 'internal error' });
  if (next) void next;
});

app.listen(APP_PORT, APP_HOST, () => {
  const urls = listUrls();
  console.log(`\n  TEXMEX BOT control app listening on http://${APP_HOST}:${APP_PORT}`);
  for (const u of urls) console.log(`    -> ${u}`);
  console.log(`  controlling PM2 app "${BOT_PM2_NAME}" (bot port ${BOT_HTTP_PORT})\n`);
});

// Graceful shutdown so PM2 restarts are clean.
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    try {
      app.close?.();
    } catch {
      /* ignore */
    }
    process.exit(0);
  });
}

export { buildStatus, listUrls };
