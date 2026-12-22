import fs from 'node:fs';
import path from 'node:path';
import NodeCache from 'node-cache';
import config from '../config.js';
import { cleanPhoneNumber } from './env.js';
import { logger } from './logger.js';

const dbPath = path.join(config.dataDir, 'texmex-db.json');

const defaultDb = () => ({
  settings: {
    prefix: config.prefix,
    multiPrefix: config.multiPrefix,
    mode: config.mode,
    autoRead: config.autoRead,
    autoStatusView: config.autoStatusView,
    autoStatusReact: config.autoStatusReact,
    statusReactEmoji: config.statusReactEmoji,
    autoTyping: config.autoTyping,
    autoRecording: config.autoRecording,
    antiDelete: config.antiDelete, // 'off' | 'chat' | 'dm'
    antiCall: config.antiCall, // 'off' | 'reject' | 'block'
    antiViewOnce: false, // auto-capture view-once media → owner DM
    autoGreet: false, // was true — prefix-free "hi"/"hello" replies flooded DMs
    nwInviteUrl: 'https://whatsapp.com/channel/0029VbDqFfX9sBIErRjvcH1O', // Nodewave join link
    nwChannels: [], // creator-added channels: {id,name,url,createdAt,createdBy}
    nwReactions: {}, // per-channel emoji tally: { [channelId]: { '👍': 3 } }
    autoChannelReact: false, // .chreact on|off — react to every new channel post
    channelReactEmojis: ['🔥', '💚', '⚡'], // .arc sets this pool
    channelReactCount: 1, // how many emoji per post
    channelStats: { posts: 0, reacted: 0, since: null }, // growth telemetry
    menuImage: config.menuImage,
    autoSetBotDp: config.autoSetBotDp,
    cooldownSeconds: Number.parseInt(process.env.COOLDOWN_SECONDS || '0', 10) || 0,
    chatbotMode: (process.env.CHATBOT_MODE || 'off').toLowerCase(), // 'off' | 'dm' | 'group' | 'all'
    autoVoice: true,
    ttsVoice: (process.env.TTS_VOICE || 'andrew').toLowerCase(),
    autoSetBio: config.autoSetBio,
    customBio: '',
    // ── T&C gates (defaults are deliberately CLOSED) ──────────────────────
    // Whoever pairs the bot to their own WhatsApp becomes m.isOwner, so these
    // three are checked against OWNER_NUMBER as well as isOwner. Flip them with
    // `.settings <key> on` — only the real owner can change them.
    allowDpChange: false, // false → nobody may change a DP until the owner opts in
    allowSessionExport: false, // false → .getsession never sends a session string
    promptAccess: false, // false → no approval queue; true → gated until approved
    approvedUsers: [], // phone numbers cleared by `.approve`
    pendingUsers: [], // numbers that said `.hi` and are waiting to be added
    selectNext: false, // was true — the tappable "what next?" sheet after each command
    theme: 'nothi', // reply theme preset — see plugins/settings.js THEMES
    autoStatusPush: {
      enabled: false,
      intervalMinutes: 180,
      category: 'mix', // 'mix' | 'motivation' | 'quote' | 'psychology' | 'bible' | 'prayer'
      subcategories: ['bible_promise', 'morning_prayer', 'morning_discipline', 'cognitive_bias']
    }
  },
  slotConfigs: {},
  slotContacts: {},
  sudo: [...new Set([config.ownerNumber, ...config.sudoNumbers].filter(Boolean))],
  contacts: [],
  groups: {},
  stats: {
    commandsExecuted: 0,
    messagesProcessed: 0,
    startedAt: Date.now()
  }
});

let state = defaultDb();
let saveTimer = null;

export function loadDatabase() {
  try {
    if (fs.existsSync(dbPath)) {
      const raw = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
      const base = defaultDb();
      state = {
        settings: {
          ...base.settings,
          ...(raw.settings || {}),
          autoStatusPush: {
            ...base.settings.autoStatusPush,
            ...(raw.settings?.autoStatusPush || {})
          }
        },
        sudo: [...new Set([...base.sudo, ...(Array.isArray(raw.sudo) ? raw.sudo : [])].filter(Boolean))],
        slotConfigs: raw.slotConfigs && typeof raw.slotConfigs === 'object' ? raw.slotConfigs : {},
        slotContacts: raw.slotContacts && typeof raw.slotContacts === 'object' ? raw.slotContacts : {},
        contacts: Array.isArray(raw.contacts) ? raw.contacts.slice(-2500) : [],
        groups: raw.groups && typeof raw.groups === 'object' ? raw.groups : {},
        stats: {
          ...base.stats,
          commandsExecuted: Number(raw.stats?.commandsExecuted || 0),
          messagesProcessed: Number(raw.stats?.messagesProcessed || 0)
        }
      };
    } else {
      saveDatabaseSync();
    }
  } catch (err) {
    logger.warn('STORE', `Database initialized with defaults (${err.message})`);
    state = defaultDb();
  }
  return state;
}

export function saveDatabaseSync() {
  try {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    const tmp = `${dbPath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmp, dbPath);
  } catch (err) {
    logger.warn('STORE', `Could not persist database: ${err.message}`);
  }
}

export function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    saveDatabaseSync();
  }, 1200);
  if (typeof saveTimer.unref === 'function') saveTimer.unref();
}

export function getSettings() {
  return state.settings;
}

export function updateSettings(patch) {
  Object.assign(state.settings, patch);
  scheduleSave();
  return state.settings;
}

/* ── Nodewave channels ───────────────────────────────────────────────── */

export function getChannels() {
  const list = Array.isArray(state.settings.nwChannels) ? state.settings.nwChannels : [];
  return list;
}

export function addChannel({ name, url, createdBy }) {
  const list = getChannels();
  const entry = {
    id: `ch_${Date.now().toString(36)}`,
    name: String(name || 'Untitled channel').slice(0, 60),
    url: String(url),
    createdAt: new Date().toISOString(),
    createdBy: String(createdBy || 'unknown')
  };
  // never duplicate the same channel URL
  if (list.some((c) => c.url === entry.url)) {
    return { ok: false, error: 'That channel is already listed.' };
  }
  updateSettings({ nwChannels: [...list, entry] });
  return { ok: true, channel: entry };
}

export function removeChannel(id) {
  const list = getChannels();
  const next = list.filter((c) => c.id !== id);
  if (next.length === list.length) return { ok: false, error: 'No such channel.' };
  const reactions = { ...(state.settings.nwReactions || {}) };
  delete reactions[id];
  updateSettings({ nwChannels: next, nwReactions: reactions });
  return { ok: true };
}

export function getReactions() {
  return { ...(state.settings.nwReactions || {}) };
}

/** Record one tap of an emoji on a channel. One tally per channel+emoji. */
export function reactToChannel(id, emoji) {
  const list = getChannels();
  if (!list.some((c) => c.id === id)) return { ok: false, error: 'No such channel.' };
  const allowed = ['👍', '🔥', '❤️', '😂', '😮'];
  if (!allowed.includes(emoji)) return { ok: false, error: 'Unsupported reaction.' };

  const reactions = { ...(state.settings.nwReactions || {}) };
  const tally = { ...(reactions[id] || {}) };
  tally[emoji] = (Number(tally[emoji]) || 0) + 1;
  reactions[id] = tally;
  updateSettings({ nwReactions: reactions });
  return { ok: true, tally };
}

/** ── Channel auto-react (grow-your-channel) ─────────────────────────── */

export function getChannelReactConfig() {
  const st = state.settings;
  return {
    enabled: Boolean(st.autoChannelReact),
    emojis: Array.isArray(st.channelReactEmojis) && st.channelReactEmojis.length
      ? st.channelReactEmojis
      : ['🔥'],
    count: Math.max(1, Math.min(3, Number(st.channelReactCount) || 1)),
    stats: st.channelStats || { posts: 0, reacted: 0, since: null }
  };
}

export function setChannelReactEmojis(emojis) {
  const clean = [...new Set((emojis || []).filter((e) => typeof e === 'string' && e.length <= 8))].slice(0, 6);
  if (!clean.length) return { ok: false, error: 'Give me at least one emoji.' };
  updateSettings({ channelReactEmojis: clean });
  return { ok: true, emojis: clean };
}

export function setChannelReactCount(n) {
  const v = Number(n);
  if (!Number.isInteger(v) || v < 1 || v > 3) {
    return { ok: false, error: 'Count must be 1, 2 or 3.' };
  }
  updateSettings({ channelReactCount: v });
  return { ok: true, count: v };
}

/** Record one reacted post. */
export function bumpChannelStats({ reacted = false } = {}) {
  const s0 = state.settings.channelStats || { posts: 0, reacted: 0, since: null };
  updateSettings({
    channelStats: {
      posts: Number(s0.posts || 0) + 1,
      reacted: Number(s0.reacted || 0) + (reacted ? 1 : 0),
      since: s0.since || new Date().toISOString()
    }
  });
}

export function getSudoList() {
  return state.sudo;
}

export function addSudo(num) {
  const clean = cleanPhoneNumber(num);
  if (!clean) return false;
  if (!state.sudo.includes(clean)) {
    state.sudo.push(clean);
    scheduleSave();
  }
  return true;
}

export function removeSudo(num) {
  const clean = cleanPhoneNumber(num);
  const before = state.sudo.length;
  state.sudo = state.sudo.filter((n) => n !== clean);
  if (state.sudo.length !== before) scheduleSave();
  return state.sudo.length !== before;
}

export function getGroupConfig(jid) {
  if (!state.groups[jid]) {
    state.groups[jid] = {
      antilink: 'off', // 'off' | 'delete' | 'warn' | 'kick'
      antispam: 'off', // 'off' | 'warn' | 'kick'
      antistatusmention: 'off', // 'off' | 'delete' | 'warn' | 'kick'
      antibadword: false,
      badwords: ['spamlink'],
      antiViewOnce: 'inherit', // 'on' | 'off' | 'inherit' (follow bot default)
      welcome: false,
      goodbye: false,
      welcomeText: '👋 Welcome @user to *@group*!\nMembers: *@count*\n_⚡ Developed by TEXMEX with ❤️ · 🌐 https://github.com/texmexlite-67/TEMEX-MD_',
      goodbyeText: '👋 Goodbye @user from *@group*. We wish you the best!\n_🌐 https://github.com/texmexlite-67/TEMEX-MD_',
      warnings: {}
    };
  } else {
    if (!state.groups[jid].antispam) state.groups[jid].antispam = 'off';
    if (!state.groups[jid].antistatusmention) state.groups[jid].antistatusmention = 'off';
  }
  return state.groups[jid];
}

export function updateGroupConfig(jid, patch) {
  const current = getGroupConfig(jid);
  Object.assign(current, patch);
  scheduleSave();
  return current;
}

export function addWarning(groupJid, userNum) {
  const grp = getGroupConfig(groupJid);
  const key = cleanPhoneNumber(userNum) || userNum;
  grp.warnings[key] = (grp.warnings[key] || 0) + 1;
  scheduleSave();
  return grp.warnings[key];
}

export function resetWarnings(groupJid, userNum) {
  const grp = getGroupConfig(groupJid);
  const key = cleanPhoneNumber(userNum) || userNum;
  delete grp.warnings[key];
  scheduleSave();
}

export function getWarnings(groupJid, userNum) {
  const grp = getGroupConfig(groupJid);
  const key = cleanPhoneNumber(userNum) || userNum;
  return grp.warnings[key] || 0;
}

export function incrementStat(field) {
  if (typeof state.stats[field] === 'number') {
    state.stats[field] += 1;
    scheduleSave();
  }
}

export function getStats() {
  return state.stats;
}

// Bounded caches (low-memory safe on 512MB Heroku/Render/Pterodactyl instances)
export const groupCache = new NodeCache({ stdTTL: 300, checkperiod: 60, maxKeys: 500, useClones: false });
export const msgRetryCounterCache = new NodeCache({ stdTTL: 600, checkperiod: 120, maxKeys: 2000 });
export const messageStore = new NodeCache({ stdTTL: 1800, checkperiod: 120, maxKeys: 1500, useClones: false });

export function cacheIncomingMessage(rawMsg) {
  if (!rawMsg?.key?.id || !rawMsg.message) return;
  const compositeKey = `${rawMsg.key.remoteJid || ''}:${rawMsg.key.id}`;
  messageStore.set(compositeKey, rawMsg);
  messageStore.set(rawMsg.key.id, rawMsg);
}

export function getCachedMessage(remoteJid, id) {
  if (!id) return undefined;
  return messageStore.get(`${remoteJid || ''}:${id}`) || messageStore.get(id);
}

export function getSlotConfig(slotId = 'srv-1') {
  if (!state.slotConfigs) state.slotConfigs = {};
  if (!state.slotConfigs[slotId]) {
    const idx = Number(String(slotId).replace(/[^0-9]/g, '')) || 1;
    state.slotConfigs[slotId] = {
      slotId,
      label: idx === 1 ? 'SRV-01 // PRIMARY CORE' : `SRV-${String(idx).padStart(2, '0')} // CLIENT NODE`,
      botName: idx === 1 ? config.botName : `TEXMEX-NODE-${String(idx).padStart(2, '0')}`,
      prefix: state.settings.prefix || '.',
      mode: state.settings.mode || 'public',
      tickedSubcategories: ['bible_promise', 'morning_prayer', 'morning_discipline', 'cognitive_bias'],
      autoPushEnabled: false,
      autoPushIntervalMins: 120,
      toStatus: true,
      toSelf: false,
      voice: 'andrew',
      selfFreeze: false,
      frozenUsers: [],
      updatedAt: null
    };
  } else {
    if (typeof state.slotConfigs[slotId].selfFreeze !== 'boolean') {
      state.slotConfigs[slotId].selfFreeze = false;
    }
    if (!Array.isArray(state.slotConfigs[slotId].frozenUsers)) {
      state.slotConfigs[slotId].frozenUsers = [];
    }
  }
  return state.slotConfigs[slotId];
}

// Runtime LID <-> Phone Number cache & queued unread DM keys for instant 2-blue-tick release
const lidToPnDigits = new Map();
const pnDigitsToLid = new Map();
const frozenPendingKeys = new Map(); // `${slotId}:${normChatJid}` -> WAMessageKey[]

function normalizeJidBase(jid = '') {
  if (!jid || typeof jid !== 'string') return '';
  const [userPart, serverPart] = jid.trim().split('@');
  if (!userPart || !serverPart) return '';
  const cleanUser = userPart.split(':')[0];
  return `${cleanUser}@${serverPart.toLowerCase()}`;
}

function extractPnDigits(jidOrNum = '') {
  if (!jidOrNum || typeof jidOrNum !== 'string') return '';
  const trimmed = jidOrNum.trim();
  if (trimmed.includes('@')) {
    const [u, s] = trimmed.split('@');
    if (s && s.toLowerCase() === 'lid') {
      const normLid = `${u.split(':')[0]}@lid`;
      return lidToPnDigits.get(normLid) || '';
    }
    if (s && s.toLowerCase() !== 's.whatsapp.net' && s.toLowerCase() !== 'c.us') {
      return '';
    }
    return u.split(':')[0].replace(/[^0-9]/g, '');
  }
  return trimmed.replace(/[^0-9]/g, '');
}

export function recordLidPnMapping(jidA = '', jidB = '') {
  const normA = normalizeJidBase(jidA);
  const normB = normalizeJidBase(jidB);
  if (!normA || !normB) return;
  let lid = '';
  let pn = '';
  if (normA.endsWith('@lid') && normB.endsWith('@s.whatsapp.net')) {
    lid = normA;
    pn = normB.split('@')[0].replace(/[^0-9]/g, '');
  } else if (normB.endsWith('@lid') && normA.endsWith('@s.whatsapp.net')) {
    lid = normB;
    pn = normA.split('@')[0].replace(/[^0-9]/g, '');
  }
  if (lid && pn) {
    lidToPnDigits.set(lid, pn);
    pnDigitsToLid.set(pn, lid);
  }
}

export function getFreezeState(slotId = 'srv-1') {
  const slot = getSlotConfig(slotId);
  return {
    slotId,
    selfFreeze: Boolean(slot.selfFreeze),
    frozenUsers: Array.isArray(slot.frozenUsers) ? slot.frozenUsers : []
  };
}

export function setSelfFreeze(slotId = 'srv-1', enabled = true) {
  const slot = getSlotConfig(slotId);
  slot.selfFreeze = Boolean(enabled);
  slot.updatedAt = new Date().toISOString();
  if (slotId === 'srv-1') {
    state.settings.selfFreeze = slot.selfFreeze;
  }
  scheduleSave();
  return getFreezeState(slotId);
}

export function addFrozenUser(slotId = 'srv-1', { number = '', jid = '', lid = '', label = '' } = {}) {
  const slot = getSlotConfig(slotId);
  const normJid = normalizeJidBase(jid);
  const normLid = normalizeJidBase(lid) || (normJid.endsWith('@lid') ? normJid : '');
  const cleanDigits =
    cleanPhoneNumber(number) ||
    extractPnDigits(normJid) ||
    (normLid ? lidToPnDigits.get(normLid) || '' : '');

  const finalJid = cleanDigits
    ? `${cleanDigits}@s.whatsapp.net`
    : normJid.endsWith('@s.whatsapp.net')
      ? normJid
      : '';
  const finalLid = normLid || (cleanDigits ? pnDigitsToLid.get(cleanDigits) || '' : '');
  const id = cleanDigits || finalLid || normJid;
  if (!id) return null;

  if (finalLid && cleanDigits) {
    lidToPnDigits.set(finalLid, cleanDigits);
    pnDigitsToLid.set(cleanDigits, finalLid);
  }

  const existing = slot.frozenUsers.find(
    (u) =>
      (cleanDigits && u.number === cleanDigits) ||
      (finalJid && u.jid === finalJid) ||
      (finalLid && u.lid === finalLid) ||
      u.id === id
  );

  if (existing) {
    if (cleanDigits && !existing.number) existing.number = cleanDigits;
    if (finalJid && !existing.jid) existing.jid = finalJid;
    if (finalLid && !existing.lid) existing.lid = finalLid;
    if (label && !existing.label) existing.label = String(label).slice(0, 60);
    existing.updatedAt = new Date().toISOString();
    scheduleSave();
    return { entry: existing, alreadyFrozen: true };
  }

  const entry = {
    id,
    number: cleanDigits || '',
    jid: finalJid || '',
    lid: finalLid || '',
    label: String(label || (cleanDigits ? `+${cleanDigits}` : id)).slice(0, 60),
    addedAt: new Date().toISOString()
  };
  slot.frozenUsers.push(entry);
  slot.updatedAt = new Date().toISOString();
  scheduleSave();
  return { entry, alreadyFrozen: false };
}

export function removeFrozenUser(slotId = 'srv-1', target = '') {
  const slot = getSlotConfig(slotId);
  const raw = String(target || '').trim();
  if (!raw) return { removed: 0, remaining: slot.frozenUsers.length };

  if (raw.toLowerCase() === 'all' || raw.toLowerCase() === 'clear') {
    const count = slot.frozenUsers.length;
    slot.frozenUsers = [];
    slot.updatedAt = new Date().toISOString();
    scheduleSave();
    return { removed: count, remaining: 0 };
  }

  const normJid = normalizeJidBase(raw);
  const digits = extractPnDigits(raw) || cleanPhoneNumber(raw);
  const before = slot.frozenUsers.length;

  slot.frozenUsers = slot.frozenUsers.filter((u) => {
    if (digits && u.number && u.number === digits) return false;
    if (normJid && (u.jid === normJid || u.lid === normJid || u.id === normJid)) return false;
    if (u.id === raw) return false;
    return true;
  });

  const removed = before - slot.frozenUsers.length;
  if (removed > 0) {
    slot.updatedAt = new Date().toISOString();
    scheduleSave();
  }
  return { removed, remaining: slot.frozenUsers.length };
}

/**
 * Determine whether an incoming WhatsApp message should be frozen (single grey tick ✓).
 * Strictly excludes groups (@g.us), newsletters (@newsletter), and status@broadcast!
 */
export function isFrozenDm(
  slotId = 'srv-1',
  { chatJid = '', senderJid = '', senderAlt = '', participantPn = '', isGroup = false, botNumber = '' } = {}
) {
  if (isGroup) return { frozen: false, mode: null };
  const normChat = normalizeJidBase(chatJid);
  if (
    !normChat ||
    normChat.endsWith('@g.us') ||
    normChat.endsWith('@newsletter') ||
    normChat.endsWith('@broadcast') ||
    normChat === 'status@broadcast'
  ) {
    return { frozen: false, mode: null };
  }

  // Learn LID <-> PN pairs whenever present
  if (senderAlt) {
    recordLidPnMapping(normChat, senderAlt);
    if (senderJid) recordLidPnMapping(senderJid, senderAlt);
  }
  if (participantPn) {
    recordLidPnMapping(normChat, participantPn);
    if (senderJid) recordLidPnMapping(senderJid, participantPn);
  }

  const candidateDigits = new Set(
    [
      extractPnDigits(normChat),
      extractPnDigits(senderJid),
      extractPnDigits(senderAlt),
      extractPnDigits(participantPn)
    ].filter(Boolean)
  );

  // Never freeze owner's own Saved Messages self-chat
  if (botNumber && candidateDigits.has(cleanPhoneNumber(botNumber))) {
    return { frozen: false, mode: null };
  }

  const slot = getSlotConfig(slotId);
  if (slot.selfFreeze) {
    return { frozen: true, mode: 'self', entry: null };
  }

  if (!Array.isArray(slot.frozenUsers) || slot.frozenUsers.length === 0) {
    return { frozen: false, mode: null };
  }

  const normSender = normalizeJidBase(senderJid);
  const normAlt = normalizeJidBase(senderAlt);

  for (const entry of slot.frozenUsers) {
    const matchByNumber = entry.number && candidateDigits.has(entry.number);
    const matchByJid =
      (entry.jid && (entry.jid === normChat || entry.jid === normSender || entry.jid === normAlt)) ||
      (entry.lid && (entry.lid === normChat || entry.lid === normSender || entry.lid === normAlt));

    if (matchByNumber || matchByJid) {
      // Backfill newly discovered LID or number for rock-solid future matches
      let dirty = false;
      if (!entry.lid && normChat.endsWith('@lid')) {
        entry.lid = normChat;
        dirty = true;
      }
      if (!entry.number && candidateDigits.size > 0) {
        entry.number = [...candidateDigits][0];
        entry.jid = `${entry.number}@s.whatsapp.net`;
        dirty = true;
      }
      if (dirty) scheduleSave();
      return { frozen: true, mode: 'user', entry };
    }
  }

  return { frozen: false, mode: null };
}

export function queueFrozenMessageKey(slotId = 'srv-1', chatJid = '', key = null) {
  const normChat = normalizeJidBase(chatJid);
  if (!normChat || !key?.id) return;
  const mapKey = `${slotId}:${normChat}`;
  const list = frozenPendingKeys.get(mapKey) || [];
  if (!list.some((k) => k.id === key.id)) {
    list.push({
      remoteJid: key.remoteJid || chatJid,
      id: key.id,
      fromMe: false,
      ...(key.participant ? { participant: key.participant } : {})
    });
    if (list.length > 100) list.splice(0, list.length - 100);
    frozenPendingKeys.set(mapKey, list);
  }
}

export function consumeFrozenMessageKeys(slotId = 'srv-1', chatJid = '') {
  const normChat = normalizeJidBase(chatJid);
  if (!normChat) return [];
  const mapKey = `${slotId}:${normChat}`;
  const keys = frozenPendingKeys.get(mapKey) || [];
  frozenPendingKeys.delete(mapKey);

  // Also check any linked LID/PN twin chat queue for the same user
  const digits = extractPnDigits(normChat);
  const twinJid = normChat.endsWith('@lid')
    ? digits
      ? `${digits}@s.whatsapp.net`
      : ''
    : digits && pnDigitsToLid.get(digits)
      ? pnDigitsToLid.get(digits)
      : '';

  if (twinJid) {
    const twinKey = `${slotId}:${twinJid}`;
    const twinList = frozenPendingKeys.get(twinKey) || [];
    frozenPendingKeys.delete(twinKey);
    return [...keys, ...twinList];
  }
  return keys;
}

export function updateSlotConfig(slotId, patch = {}) {
  const cur = getSlotConfig(slotId);
  Object.assign(cur, patch, { updatedAt: new Date().toISOString() });
  if (slotId === 'srv-1') {
    if (patch.prefix) state.settings.prefix = patch.prefix;
    if (patch.mode) state.settings.mode = patch.mode;
  }
  scheduleSave();
  return cur;
}

export function getSavedSlotIds() {
  return Object.keys(state.slotConfigs || {});
}

/**
 * Record known @s.whatsapp.net contact JIDs so Status Push reaches active contacts.
 */
export function registerContactJid(jid, slotId = 'srv-1') {
  if (!jid || typeof jid !== 'string') return;
  const cleanUser = jid.split('@')[0]?.split(':')[0]?.replace(/[^0-9]/g, '');
  if (!cleanUser || cleanUser.length < 7 || cleanUser.length > 16) return;
  const norm = `${cleanUser}@s.whatsapp.net`;

  if (slotId && slotId !== 'srv-1') {
    if (!state.slotContacts) state.slotContacts = {};
    if (!Array.isArray(state.slotContacts[slotId])) state.slotContacts[slotId] = [];
    if (!state.slotContacts[slotId].includes(norm)) {
      state.slotContacts[slotId].push(norm);
      if (state.slotContacts[slotId].length > 1500) {
        state.slotContacts[slotId] = state.slotContacts[slotId].slice(-1500);
      }
      scheduleSave();
    }
    return;
  }

  if (!state.contacts.includes(norm)) {
    state.contacts.push(norm);
    if (state.contacts.length > 2500) {
      state.contacts = state.contacts.slice(-2500);
    }
    scheduleSave();
  }
}

export function getStatusAudienceJids(botJid = '', slotId = 'srv-1') {
  const cleanBot = botJid ? botJid.split('@')[0]?.split(':')[0]?.replace(/[^0-9]/g, '') : '';

  // Isolate client server Status audiences from Primary Server contacts!
  if (slotId && slotId !== 'srv-1') {
    const slotSet = new Set((state.slotContacts && state.slotContacts[slotId]) || []);
    if (cleanBot) slotSet.add(`${cleanBot}@s.whatsapp.net`);
    return Array.from(slotSet);
  }

  const set = new Set(state.contacts || []);
  for (const num of state.sudo || []) {
    if (num) set.add(`${num}@s.whatsapp.net`);
  }
  if (config.ownerNumber) {
    set.add(`${config.ownerNumber}@s.whatsapp.net`);
  }
  // Also harvest cached group participant phone-number JIDs
  for (const key of groupCache.keys()) {
    const meta = groupCache.get(key);
    for (const p of meta?.participants || []) {
      const candidate = p.phoneNumber || p.id;
      if (candidate?.endsWith('@s.whatsapp.net')) {
        const clean = candidate.split('@')[0]?.split(':')[0]?.replace(/[^0-9]/g, '');
        if (clean) set.add(`${clean}@s.whatsapp.net`);
      }
    }
  }
  if (cleanBot) {
    set.add(`${cleanBot}@s.whatsapp.net`);
  }
  return Array.from(set);
}

loadDatabase();
