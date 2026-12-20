/**
 * TEXMEX-MD — ACCESS CONTROL
 * ───────────────────────────────────────────────────────────────────────────
 * The bot's terms of service matter most when somebody *else* pairs this bot
 * to their own WhatsApp. The moment they do, their number becomes `botNum`,
 * and `m.isOwner` (lib/serialize.js) turns TRUE for them — because it is
 * literally "the number this account is logged in as". That means `ownerOnly`
 * alone would hand a paired client your session export, your DP controls and
 * your approval queue.
 *
 * `isRealOwner()` is the check that does NOT move when the bot is re-paired:
 * it compares against OWNER_NUMBER from .env, which only you control.
 *
 * Two layers, on purpose:
 *   1. isRealOwner(m)  → "is this actually the bot's owner?"
 *   2. gate()          → "has the owner opened this switch?"
 *
 * A paired client fails layer 1 even when every switch is ON.
 */

import config from '../config.js';
import { getSettings, updateSettings } from './store.js';

/** The owner's number as stored in config (empty string when unset). */
const OWNER_NUM = String(config.ownerNumber || '').replace(/\D/g, '');

/**
 * True only for the configured owner (or the linked device itself).
 * @param {{isOwner?:boolean, senderNumber?:string, fromMe?:boolean}} m
 */
export function isRealOwner(m) {
  if (!m) return false;
  // The linked device sending to itself is always the owner.
  if (m.fromMe) return true;
  if (!OWNER_NUM) return false;
  const sender = String(m.senderNumber || '').replace(/\D/g, '');
  return Boolean(sender) && sender === OWNER_NUM;
}

/** True when OWNER_NUMBER has been configured at all. */
export function hasOwnerNumber() {
  return Boolean(OWNER_NUM);
}

/** Flip a switch. Only the real owner may do this. */
export function setGate(key, value) {
  updateSettings({ [key]: Boolean(value) });
  return getSettings()[key];
}

/**
 * Read a T&C gate.
 * @param {'allowDpChange'|'allowSessionExport'|'promptAccess'} key
 * @returns {boolean}
 */
export function gateOpen(key) {
  return Boolean(getSettings()[key]);
}

/**
 * Full check for a sensitive action: the switch must be ON *and* the caller
 * must be the real owner.
 * @returns {{allowed:boolean, reason:string}}
 */
export function checkGate(m, key, label) {
  if (!gateOpen(key)) {
    return {
      allowed: false,
      reason:
        `${label} is *OFF* by default (terms of service).\n` +
        `The bot owner can open it with *.settings ${key} on*.`
    };
  }
  if (!isRealOwner(m)) {
    return {
      allowed: false,
      reason: `🔒 ${label} is restricted to the bot owner (${OWNER_NUM ? `+${OWNER_NUM}` : 'set OWNER_NUMBER'}).`
    };
  }
  return { allowed: true, reason: '' };
}

/** Phone numbers the owner has cleared via `.approve`. */
export function getApprovedUsers() {
  const list = getSettings().approvedUsers;
  return Array.isArray(list) ? list.filter(Boolean) : [];
}

export function approveUser(number) {
  const n = String(number || '').replace(/\D/g, '');
  if (!n) return false;
  const list = getApprovedUsers();
  if (list.includes(n)) return false;
  updateSettings({ approvedUsers: [...list, n] });
  return true;
}

export function rejectUser(number) {
  const n = String(number || '').replace(/\D/g, '');
  const list = getApprovedUsers();
  if (!list.includes(n)) return false;
  updateSettings({ approvedUsers: list.filter((x) => x !== n) });
  return true;
}

export function isApproved(m) {
  const n = String(m?.senderNumber || '').replace(/\D/g, '');
  return Boolean(n) && getApprovedUsers().includes(n);
}

/**
 * Commands that stay open even while `promptAccess` is ON.
 *
 * A gated bot that also hides `.menu` and `.pair` is a dead end: a new member
 * could not find out who to ask or how to be added. Navigation stays public,
 * everything else waits for `.approve`.
 */
const PROMPT_FREE = new Set([
  'menu', 'help', 'list', 'commands',
  'pair', 'paircode', 'pairing',
  'owner', 'creator', 'dev',
  'website', 'web', 'links', 'ports',
  'plugins', 'plugin',
  'alive', 'bot', 'status',
  'ping', 'categories', 'menucats', 'explore'
]);

/** True when this command may run without prior approval. */
export function isPromptFree(name) {
  return PROMPT_FREE.has(String(name || '').toLowerCase());
}

/**
 * The commands that let a member *ask* for access. `.hi` is the canonical one:
 * it is what a stranger sends first, so it must stay open while everything else
 * is shut — and saying it puts the number in front of the owner.
 */
const PROMPT_COMMANDS = new Set(['hi', 'hello', 'hey', 'mambo', 'poa']);

export function isPromptCommand(name) {
  return PROMPT_COMMANDS.has(String(name || '').toLowerCase());
}

/** Numbers waiting to be added. Returns true when this one was new. */
export function addPendingUser(number) {
  const n = String(number || '').replace(/\D/g, '');
  if (!n) return false;
  const list = Array.isArray(getSettings().pendingUsers) ? getSettings().pendingUsers : [];
  if (list.includes(n)) return false;
  updateSettings({ pendingUsers: [...list, n] });
  return true;
}

export function getPendingUsers() {
  const list = getSettings().pendingUsers;
  return Array.isArray(list) ? list.filter(Boolean) : [];
}

/** Drop a number from the waiting list once it has been decided on. */
export function clearPendingUser(number) {
  const n = String(number || '').replace(/\D/g, '');
  const list = getPendingUsers();
  if (!list.includes(n)) return false;
  updateSettings({ pendingUsers: list.filter((x) => x !== n) });
  return true;
}

export { OWNER_NUM as OWNER_NUMBER };
