import { proto } from '@whiskeysockets/baileys';

/**
 * INTERACTIVE RESPONSE ENGINE
 * ───────────────────────────────────────────────────────────────────────────
 * Three ways to give a user a pickable list, in order of reliability:
 *
 *  1. NATIVE LIST       — WhatsApp's own dropdown (ListMessage). Renders as a
 *                         real "Select" sheet with grouped rows. Needs the
 *                         client to accept native flows, which recent WhatsApp
 *                         builds increasingly drop for bots.
 *  2. BUTTONS           — up to ~3 tappable quick-reply buttons.
 *  3. NUMBERED FALLBACK — always works: "reply with a number".
 *
 * Every send attempts native first, then falls back, and finally reports which
 * method actually landed so the caller can tell the user how to interact.
 */

const MAX_LIST_ROWS = 10;
const MAX_BUTTONS = 3;

function trim(str, n = 72) {
  const s = String(str ?? '').replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

/**
 * Build a native single-select list payload.
 * @param {{title:string, body:string, footer?:string, buttonText?:string,
 *          sections:Array<{title:string, rows:Array<{id:string,title:string,description?:string}>}>}} spec
 */
export function buildList(spec) {
  const sections = (spec.sections || [])
    .map((sec) => ({
      title: trim(sec.title, 24),
      rows: (sec.rows || []).slice(0, MAX_LIST_ROWS).map((r) => ({
        rowId: String(r.id).slice(0, 200),
        title: trim(r.title, 24),
        description: trim(r.description || '', 72)
      }))
    }))
    .filter((sec) => sec.rows.length);

  if (!sections.length) return null;

  return {
    listMessage: {
      title: trim(spec.title || '', 60),
      description: trim(spec.body || '', 1024),
      buttonText: trim(spec.buttonText || 'Select', 20),
      footerText: trim(spec.footer || '', 60),
      listType: proto.Message.ListMessage.ListType.SINGLE_SELECT,
      sections
    }
  };
}

/**
 * Build quick-reply buttons.
 * @param {{text:string, footer?:string, buttons:Array<{id:string,text:string}>}} spec
 */
export function buildButtons(spec) {
  const buttons = (spec.buttons || []).slice(0, MAX_BUTTONS).map((b) => ({
    buttonId: String(b.id).slice(0, 200),
    buttonText: { displayText: trim(b.text, 20) },
    type: 1
  }));
  if (!buttons.length) return null;

  return {
    buttonsMessage: {
      contentText: trim(spec.text || '', 1024),
      footerText: trim(spec.footer || '', 60),
      buttons,
      headerType: 1
    }
  };
}

/** Always-works plain-text rendition of the same options. */
export function buildNumbered(spec, prefix = '.') {
  const lines = [spec.body || '', ''];
  let n = 0;
  for (const sec of spec.sections || []) {
    if (sec.title) lines.push(`*${sec.title}*`);
    for (const row of sec.rows || []) {
      n += 1;
      lines.push(
        `${n}. ${row.title}${row.description ? `\n    _${trim(row.description, 60)}_` : ''}`
      );
    }
  }
  lines.push('', `Reply with a number, or send *${prefix}pick <number>*`);
  return { text: lines.join('\n'), count: n };
}

/**
 * Send a selectable list, degrading gracefully.
 * @returns {Promise<{method:'list'|'buttons'|'text', count:number, ids:string[]}>}
 */
export async function sendSelectable(sock, chat, spec, { quoted, prefix = '.' } = {}) {
  const ids = (spec.sections || []).flatMap((s) => (s.rows || []).map((r) => String(r.id)));
  const total = ids.length;

  // 1. try the native list
  const listPayload = buildList(spec);
  if (listPayload && total > 1) {
    try {
      await sock.sendMessage(chat, listPayload, quoted ? { quoted } : undefined);
      return { method: 'list', count: total, ids };
    } catch {
      /* fall through */
    }
  }

  // 2. try buttons — only useful when there are a few options
  if (total >= 1 && total <= MAX_BUTTONS) {
    const btnPayload = buildButtons({
      text: spec.body || spec.title || 'Choose',
      footer: spec.footer,
      buttons: (spec.sections || [])
        .flatMap((s) => s.rows || [])
        .map((r) => ({ id: r.id, text: r.title }))
    });
    if (btnPayload) {
      try {
        await sock.sendMessage(chat, btnPayload, quoted ? { quoted } : undefined);
        return { method: 'buttons', count: total, ids };
      } catch {
        /* fall through */
      }
    }
  }

  // 3. numbered text — guaranteed
  const numbered = buildNumbered(spec, prefix);
  await sock.sendMessage(chat, { text: numbered.text }, quoted ? { quoted } : undefined);
  return { method: 'text', count: total, ids };
}

/**
 * Normalise whatever the user sent back into a chosen id.
 * Handles: row id, list response id, button id, or a plain number.
 */
export function resolveSelection(message, ids) {
  const m = message?.message || message || {};

  // native list / button response
  const single =
    m.listResponseMessage?.singleSelectReply?.selectedRowId ||
    m.buttonsResponseMessage?.selectedButtonId ||
    m.templateButtonReplyMessage?.selectedId;

  if (single) {
    const hit = ids.find((id) => id === single) || ids.find((id) => single.endsWith(id));
    if (hit) return hit;
  }

  // plain number
  const text = m.conversation || m.extendedTextMessage?.text || '';
  const n = Number.parseInt(String(text).trim(), 10);
  if (Number.isFinite(n) && n >= 1 && n <= ids.length) return ids[n - 1];

  return null;
}

/** Typical reaction set — used for the "cool effect" acknowledgement. */
export const EFFECT_REACTIONS = {
  ok: '⚡',
  working: '⏳',
  done: '✅',
  fail: '❌',
  music: '🎵',
  movie: '🎬',
  ai: '🤖',
  menu: '🧭'
};

/**
 * Acknowledge a command with a reaction, then run it.
 * Reacting first is what makes a bot feel responsive even when the real work
 * takes several seconds.
 */
export async function withEffect(m, emoji, fn) {
  try {
    if (m?.react) await m.react(emoji);
  } catch {
    /* reactions are cosmetic — never fail the command over one */
  }
  return fn();
}
