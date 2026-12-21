/**
 * NEXUS command set
 *
 * ╭──〔 NEXUS // … 〕──────────────╮
 * │ body line
 * ╰───────────────────────────────╯
 *
 * Five commands that were specified but never built, plus the shared
 * formatting path they all go through (nexusOutput) so `.mode scifi|plain`
 * can turn the border off without touching every call site.
 *
 * Nothing here is owner-only unless it has to be: .scan, .brief, .mission,
 * .remind and .forget are ordinary public commands, gated by the normal
 * mode/prompt-access checks the handler already applies to everything.
 */
import { askTexmexAi, isAiError, clearUserAiMemory } from '../lib/ai.js';
import { nexusOutput } from '../lib/style.js';

/* ── formatting ─────────────────────────────────────────────────── */

/**
 * Turn provider output into card-ready lines. Long lines are wrapped so the
 * box border still lines up, and blank lines are dropped so a stray \n in a
 * model reply cannot punch a hole in the left rule.
 */
function toLines(text, width = 40) {
  const out = [];
  for (const para of String(text || '').split(/\r?\n/)) {
    const line = para.replace(/\s+$/, '');
    if (!line.trim()) continue;
    if ([...line].length <= width) {
      out.push(line);
      continue;
    }
    let cur = '';
    for (const word of line.split(/\s+/)) {
      if (cur && [...cur].length + 1 + [...word].length > width) {
        out.push(cur);
        cur = word;
      } else {
        cur = cur ? `${cur} ${word}` : word;
      }
    }
    if (cur) out.push(cur);
  }
  return out.length ? out : ['(no output)'];
}

function card(settings, title, lines) {
  return nexusOutput(title, lines, settings?.nexusStyle);
}

/* ── .scan: deterministic URL analysis, no network, no AI ───────── */

const SHORTENERS = new Set([
  'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'is.gd', 'buff.ly',
  'cutt.ly', 'ow.ly', 'shorturl.at', 'rb.gy', 'tiny.cc', 'rebrand.ly'
]);

// TLDs with a reputation for disposable phishing kits. Deliberately short:
// a false "dangerous" on a legitimate site costs more trust than a miss.
const RISKY_TLDS = new Set([
  'zip', 'mov', 'top', 'xyz', 'tk', 'ml', 'ga', 'cf', 'gq', 'icu',
  'cam', 'rest', 'bond', 'cfd', 'click', 'link', 'sbs', 'cyou'
]);

const PHISH_WORDS = [
  'login', 'signin', 'verify', 'password', 'secure', 'banking', 'wallet',
  'confirm', 'account', 'update', 'unlock', 'suspend', 'invoice', 'payment',
  'credential', 'otp', 'recover', 'reactivate'
];

const SCAM_PHRASES = [
  'you have won', 'congratulations you won', 'claim your prize',
  'kindly send', 'western union', 'moneygram', 'account will be suspended',
  'verify your account', 'confirm your identity', 'click this link immediately',
  'i am stranded', 'stuck abroad', 'double your money', 'guaranteed profit',
  'bitcoin investment', 'loan approved', 'send your card details',
  'share your otp', 'upload your id', 'urgent response needed'
];

function looksLikeUrl(token) {
  if (!token) return false;
  return /^(https?:\/\/|www\.)\S+$/i.test(token) ||
    /^[\w-]+(\.[\w-]{2,})+(\/\S*)?$/i.test(token);
}

function verdictFor(score) {
  if (score >= 5) return '⛔ DANGEROUS';
  if (score >= 3) return '⚠️ SUSPICIOUS';
  if (score >= 1) return '🟡 LOW RISK';
  return '✅ CLEAN';
}

/** Score a URL purely from its own shape — zero network calls. */
function scanUrl(raw) {
  const signals = [];
  let score = 0;
  const add = (n, msg) => {
    score += n;
    signals.push(`${msg} (+${n})`);
  };

  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
  let u;
  try {
    u = new URL(candidate);
  } catch {
    return { score: 99, signals: ['Not a parseable address'] };
  }

  const host = u.hostname.toLowerCase();
  const haystack = `${host}${u.pathname}${u.search}`.toLowerCase();
  const labels = host.split('.');

  if (u.protocol === 'http:') add(1, 'Plain HTTP — no transport encryption');
  if (u.username) add(2, 'Embedded credentials (@-trick hides the real host)');
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) add(2, 'Host is a raw IP address, not a domain');
  if (host.includes('xn--')) add(2, 'Punycode host — possible look-alike domain');
  if (!host.includes('.')) add(2, 'Host has no dot — not a public domain');
  if (labels.length > 4) add(1, `Deeply nested subdomains (${labels.length} labels)`);
  if (host.length > 45) add(1, 'Unusually long hostname');
  if (u.port && !['80', '443'].includes(u.port)) add(1, `Non-standard port :${u.port}`);

  const tld = labels[labels.length - 1] || '';
  if (RISKY_TLDS.has(tld)) add(1, `High-abuse TLD .${tld}`);
  if (SHORTENERS.has(host)) add(2, 'Link shortener hides the real destination');

  const hits = PHISH_WORDS.filter((w) => haystack.includes(w));
  if (hits.length) add(Math.min(3, hits.length), `Phishing keywords: ${hits.slice(0, 4).join(', ')}`);

  if (u.search.length > 80) add(1, 'Very long query string');
  if (candidate.length > 120) add(1, 'Very long address');

  return { score, signals, host };
}

/** Last-resort text scan used when the AI chain is down. */
function scanTextLocally(text) {
  const lower = String(text || '').toLowerCase();
  const hits = SCAM_PHRASES.filter((p) => lower.includes(p));
  const score = hits.length * 2;
  return {
    score,
    signals: hits.length
      ? hits.slice(0, 5).map((h) => `Matched scam phrase: "${h}" (+2)`)
      : ['No known scam phrasing detected']
  };
}

/* ── .remind: in-memory timers ──────────────────────────────────── */

const reminders = new Map();
let reminderSeq = 0;

const UNIT_MS = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
const MAX_REMINDER_MS = 86400000; // 24h — beyond this a restart would eat it

/** Accepts `30`, `30m`, `2h`, `1h30m`, `45s`. Bare numbers mean minutes. */
function parseDelay(str) {
  const s = String(str || '').trim().toLowerCase().replace(/\s+/g, '');
  if (!s) return null;
  if (/^\d+$/.test(s)) {
    const mins = Number(s);
    return { ms: mins * UNIT_MS.m, label: `${mins} min` };
  }
  const parts = [...s.matchAll(/(\d+)([smhd])/g)];
  if (!parts.length) return null;
  const consumed = parts.reduce((n, [, d, u]) => n + d.length + u.length, 0);
  if (consumed !== s.length) return null;
  let ms = 0;
  for (const [, d, u] of parts) ms += Number(d) * UNIT_MS[u];
  return { ms, label: parts.map(([, d, u]) => `${d}${u}`).join(' ') };
}

function pendingFor(chat) {
  return [...reminders.entries()].filter(([, r]) => r.chat === chat);
}

function scheduleReminder({ sock, chat, message, delay, settings }) {
  const id = String(++reminderSeq).padStart(3, '0');
  const dueAt = Date.now() + delay.ms;
  const timeout = setTimeout(async () => {
    reminders.delete(id);
    try {
      // Plain send on purpose: m.raw is a message key, not a live object, and
      // quoting a message that may be hours old is unreliable across restarts.
      await sock.sendMessage(chat, { text: `⏰ NEXUS REMINDER #${id}\n\n${message}` });
    } catch {
      // chat may have been left or the socket recycled — nothing to retry.
    }
  }, delay.ms);
  reminders.set(id, { timeout, dueAt, message, chat, settings });
  return id;
}

/* ── commands ───────────────────────────────────────────────────── */

export default [
  {
    name: 'scan',
    aliases: ['urlscan', 'linkscan'],
    category: 'tools',
    desc: 'Scan a link or message for phishing, scams and look-alike domains',
    usage: '.scan <url or message>',
    react: '🔍',
    async execute({ m, args, text, settings }) {
      const input = (text || '').trim() || (m.quoted?.text || '').trim();
      if (!input) {
        return m.reply(
          card(settings, 'SCAN // HELP', [
            `Usage: *.scan https://example.com*`,
            `       *.scan Check your account at bit.ly/x*`,
            '▸ URLs are scored locally — no network, no AI, instant.',
            '▸ Messages are read for scam phrasing by the AI core.'
          ])
        );
      }

      const first = input.split(/\s+/)[0];

      if (looksLikeUrl(first)) {
        const r = scanUrl(first);
        return m.reply(
          card(settings, 'THREAT SCAN', [
            `🎯 *Target:* ${first.slice(0, 70)}`,
            `🔍 *Verdict:* ${verdictFor(r.score)}`,
            `📊 *Risk score:* ${r.score}`,
            '─'.repeat(10),
            ...(r.signals.length
              ? r.signals.map((s) => `▸ ${s}`)
              : ['▸ No risk indicators found'])
          ])
        );
      }

      const ai = await askTexmexAi(
        `Scan this message for scams, phishing or social engineering. ` +
          `Reply with 4 short bullet points max, each under 18 words, ` +
          `then a final line reading VERDICT: CLEAN, SUSPICIOUS or DANGEROUS.\n\n${input}`,
        {
          systemPrompt:
            'You are a threat analyst. Be literal and specific about what is risky in the text. No preamble.'
        }
      );

      const r = isAiError(ai) ? scanTextLocally(input) : null;
      if (r) {
        return m.reply(
          card(settings, 'THREAT SCAN', [
            `🎯 *Target:* ${input.slice(0, 60)}`,
            `🔍 *Verdict:* ${verdictFor(r.score)}`,
            '─'.repeat(10),
            ...r.signals.map((s) => `▸ ${s}`),
            '_(local scan — AI core unavailable)_'
          ])
        );
      }

      return m.reply(card(settings, 'THREAT SCAN', [`🎯 *Target:* ${input.slice(0, 60)}`, ...toLines(ai)]));
    }
  },

  {
    name: 'brief',
    aliases: ['intelbrief'],
    category: 'ai',
    desc: 'Get a five-point intelligence brief on any topic',
    usage: '.brief <topic>',
    react: '📡',
    async execute({ m, text, settings }) {
      const topic = (text || '').trim() || (m.quoted?.text || '').trim();
      if (!topic) {
        return m.reply(
          card(settings, 'BRIEF // HELP', [
            'Usage: *.brief The Kenyan tea export market*',
            '▸ Returns five bullets, each under 22 words.',
            '▸ No intro, no conclusion — just the signal.'
          ])
        );
      }

      const res = await askTexmexAi(
        `Write a 5-bullet intelligence brief on: ${topic}. ` +
          `Each bullet at most 22 words, start with "• ", no introduction, ` +
          `no conclusion, no headings, no markdown.`,
        {
          systemPrompt:
            'You are NEXUS, a terse intelligence analyst. Output exactly five plain bullet points and nothing else.'
        }
      );

      return m.reply(
        card(settings, 'BRIEF', [
          `🎯 *Topic:* ${topic.slice(0, 60)}`,
          '─'.repeat(10),
          ...toLines(res)
        ])
      );
    }
  },

  {
    name: 'mission',
    aliases: ['plan', 'opplan'],
    category: 'ai',
    desc: 'Break any task into a numbered mission plan with a success test',
    usage: '.mission <task>',
    react: '🎯',
    async execute({ m, text, settings }) {
      const task = (text || '').trim() || (m.quoted?.text || '').trim();
      if (!task) {
        return m.reply(
          card(settings, 'MISSION // HELP', [
            'Usage: *.mission Launch a WhatsApp bot for my group*',
            '▸ Returns 6 numbered steps, one line each.',
            '▸ Ends with a single Success: criterion.'
          ])
        );
      }

      const res = await askTexmexAi(
        `Break this task into exactly 6 numbered steps, one line each, ` +
          `ordered so each step only depends on earlier ones. ` +
          `After the steps add one line starting "Success: " describing how ` +
          `to know it worked. No introduction, no commentary.\n\nTask: ${task}`,
        {
          systemPrompt:
            'You are NEXUS, a mission planner. Output only the numbered steps and the Success line.'
        }
      );

      return m.reply(
        card(settings, 'MISSION', [
          `🪧 *Objective:* ${task.slice(0, 60)}`,
          '─'.repeat(10),
          ...toLines(res)
        ])
      );
    }
  },

  {
    name: 'remind',
    aliases: ['reminder', 'remindme'],
    category: 'tools',
    desc: 'Schedule a reminder that comes back to this chat',
    usage: '.remind <time> <message> | .remind list | .remind cancel <id>',
    react: '⏰',
    async execute({ m, sock, args, settings }) {
      const sub = (args[0] || '').toLowerCase();

      if (sub === 'list') {
        const mine = pendingFor(m.chat);
        if (!mine.length) {
          return m.reply(
            card(settings, 'REMIND // NONE', [
              'No reminders pending in this chat.',
              `Set one: *.remind 30m Reply to Omondi*`
            ])
          );
        }
        return m.reply(
          card(settings, `REMIND // ${mine.length} PENDING`, mine.map(([id, r]) => {
            const left = Math.max(0, r.dueAt - Date.now());
            const mins = Math.ceil(left / 60000);
            return `#${id} · in ~${mins}m · ${r.message.slice(0, 34)}`;
          }))
        );
      }

      if (sub === 'cancel') {
        const id = (args[1] || '').replace(/^#/, '');
        const rec = reminders.get(id);
        if (!rec || rec.chat !== m.chat) {
          return m.reply(
            card(settings, 'REMIND // NOT FOUND', [
              `No pending reminder #${id || '?'} in this chat.`,
              'Check with *.remind list*'
            ])
          );
        }
        clearTimeout(rec.timeout);
        reminders.delete(id);
        return m.reply(
          card(settings, 'REMIND // CANCELLED', [
            `⏹️ Reminder #${id} cancelled.`,
            `Was: ${rec.message.slice(0, 40)}`
          ])
        );
      }

      const delay = parseDelay(args[0]);
      if (!delay) {
        return m.reply(
          card(settings, 'REMIND // HELP', [
            'Usage: *.remind 30m Buy milk*',
            '       *.remind 2h Call the bank*',
            '       *.remind list* · *.remind cancel 001*',
            '⏱ Accepted: 30, 30s, 45m, 2h, 1h30m — max 24h.',
            '⚠️ Pending reminders do not survive a bot restart.'
          ])
        );
      }

      if (delay.ms < 5000) {
        return m.reply(card(settings, 'REMIND // TOO SOON', ['Minimum lead time is 5 seconds.']));
      }
      if (delay.ms > MAX_REMINDER_MS) {
        return m.reply(
          card(settings, 'REMIND // TOO FAR', [
            'Maximum lead time is 24 hours.',
            'Longer than that and a restart would swallow it.'
          ])
        );
      }

      const message = args.slice(1).join(' ').trim() || m.quoted?.text || '';
      if (!message) {
        return m.reply(card(settings, 'REMIND // NO MESSAGE', ['Add what I should remind you about.']));
      }

      const id = scheduleReminder({
        sock,
        chat: m.chat,
        message,
        delay,
        settings
      });

      return m.reply(
        card(settings, 'REMIND // ARMED', [
          `⏰ Reminder *#${id}* set for *${delay.label}* from now.`,
          `📝 ${message.slice(0, 60)}`,
          `Manage: *.remind list* · *.remind cancel ${id}*`
        ])
      );
    }
  },

  {
    name: 'forget',
    aliases: ['wipeai', 'purgecontext'],
    category: 'ai',
    desc: 'Purge your rolling AI conversation memory for this bot',
    usage: '.forget',
    react: '🧬',
    async execute({ m, settings }) {
      clearUserAiMemory(m.sender);
      return m.reply(
        card(settings, 'MEMORY PURGED', [
          '🧬 Your rolling AI context buffer has been wiped.',
          '▸ Stored turns: 0',
          '▸ Next *.ai* call starts a fresh thread.',
          '_(This is the same buffer .aiclear clears.)_'
        ])
      );
    }
  }
];
