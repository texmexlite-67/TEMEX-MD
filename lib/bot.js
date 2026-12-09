import fs from 'node:fs';
import path from 'node:path';
import { Boom } from '@hapi/boom';
import QRCode from 'qrcode';
import {
  makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
  Browsers,
  jidNormalizedUser
} from '@whiskeysockets/baileys';

import config from '../config.js';
import { cleanPhoneNumber } from './env.js';
import { logger, baileysLogger } from './logger.js';
import {
  hydrateSessionFromEnv,
  exportSessionId,
  decodeSessionString,
  clearSessionDir,
  hasSavedSession
} from './session.js';
import {
  groupCache,
  msgRetryCounterCache,
  getCachedMessage,
  getSettings,
  getSlotConfig,
  updateSlotConfig,
  getSavedSlotIds,
  registerContactJid
} from './store.js';
import { attachFreezeInterceptor, syncFreezePresence } from './freeze.js';
import { syncAutoStatusScheduler } from './status-poster.js';
import { buildSubcategoryContent, dispatchSubcategoryItem } from './push-catalog.js';
import { toBoldPreservingUrls } from './style.js';
import {
  handleMessagesUpsert,
  handleGroupParticipantsUpdate,
  handleIncomingCalls
} from './handler.js';
import { extractNumber } from './serialize.js';
import { getBotDpBuffer, updateWhatsAppDp } from './avatar.js';

const DEFAULT_OPEN_SERVERS = Number.parseInt(process.env.OPEN_BOT_SERVERS || '10', 10) || 10;
const MAX_CLUSTER_SERVERS = Number.parseInt(process.env.MAX_BOT_SERVERS || '25', 10) || 25;

// Shared WA version cache across all cluster slots so boot is instant
let cachedWaVersion = null;
let cachedWaVersionAt = 0;

/**
 * WhatsApp Web client version.
 *
 * ⚠️  WhatsApp enforces a "minimum client version" fence. When the advertised
 * version is too old the server closes the handshake with
 * `<failure reason="405" location="atn|rva">` ("Connection Failure") and NO QR
 * CODE IS EVER RENDERED — the bot then retries in a loop forever, looking
 * broken/"irresponsible".
 *
 * `fetchLatestBaileysVersion()` is NOT trustworthy here: at the time of
 * writing it returns 2.3000.1043857760, which WhatsApp already rejects.
 * Empirically verified in this repo: 1043857760 → 405 on every attempt,
 * while 1070000000 / 1080000000 / 1090000000 → QR emitted immediately.
 *
 * Strategy:
 *   1. Honour WA_VERSION env override (e.g. "2.3000.1090000000").
 *   2. Otherwise take the fetched version but lift the build number to our
 *      known-good floor, so a stale registry value can never brick pairing.
 *   3. Last resort: the pinned constant below.
 */
const WA_VERSION_FLOOR = [2, 3000, 1070000000];

function parseWaVersion(raw) {
  if (!raw) return null;
  const parts = String(raw).split('.').map((n) => Number.parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  return parts;
}

function liftWaVersion(version) {
  if (!Array.isArray(version) || version.length !== 3) return [...WA_VERSION_FLOOR];
  const [maj, min, build] = version;
  const floorBuild = WA_VERSION_FLOOR[2];
  // Same major.minor but build below the fence → raise it.
  if (min <= WA_VERSION_FLOOR[1] && build < floorBuild) {
    return [maj || WA_VERSION_FLOOR[0], Math.max(min, WA_VERSION_FLOOR[1]), floorBuild];
  }
  return [maj, min, build];
}

async function resolveSharedWaVersion() {
  if (cachedWaVersion && Date.now() - cachedWaVersionAt < 30 * 60 * 1000) {
    return cachedWaVersion;
  }

  // 1. Explicit override always wins.
  const override = parseWaVersion(process.env.WA_VERSION);
  if (override) {
    cachedWaVersion = override;
    cachedWaVersionAt = Date.now();
    logger.info('WA', `Using WA_VERSION override: ${override.join('.')}`);
    return override;
  }

  // 2. Fetched version, lifted above the version fence.
  try {
    const res = await Promise.race([
      fetchLatestBaileysVersion(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 5000))
    ]);
    if (res?.version) {
      const lifted = liftWaVersion(res.version);
      if (lifted.join('.') !== res.version.join('.')) {
        logger.warn(
          'WA',
          `Baileys advertised stale client version ${res.version.join('.')} (WhatsApp rejects it with 405). ` +
            `Using ${lifted.join('.')} instead.`
        );
      }
      cachedWaVersion = lifted;
      cachedWaVersionAt = Date.now();
      return lifted;
    }
  } catch {
    // fall through to the pinned floor
  }

  // 3. Pinned known-good fallback.
  cachedWaVersion = [...WA_VERSION_FLOOR];
  cachedWaVersionAt = Date.now();
  logger.warn('WA', `Version fetch failed — using pinned ${WA_VERSION_FLOOR.join('.')}`);
  return cachedWaVersion;
}

export function maskPhoneForGrid(numStr = '') {
  const s = String(numStr || '').replace(/[^0-9]/g, '');
  if (!s) return '';
  if (s.length <= 6) return `+${s.slice(0, 2)}•••${s.slice(-2)}`;
  return `+${s.slice(0, 5)}•••${s.slice(-3)}`;
}

export class TexmexBotEngine {
  constructor({ slotId = 'srv-1', sessionDir = config.sessionDir, isPrimary = true } = {}) {
    this.slotId = slotId;
    this.sessionDir = sessionDir;
    this.isPrimary = Boolean(isPrimary);
    this.cluster = null;

    this.sock = null;
    this.freezeShield = null; // lib/freeze.js interceptor (single grey tick ✓)
    this.reconnectTimer = null;
    this.idleParkTimer = null;
    this.autoPushTimer = null;
    this.autoPushCursor = 0;
    this.reconnectAttempts = 0;
    this.isShuttingDown = false;
    this.autoPairTriggered = false;

    // Live activity + socket-health bookkeeping (exposed on the dashboard).
    this.lastUpsertAt = null;
    this.lastUpsertType = null;
    this.lastUpsertSummary = null;
    this.upsertCount = 0;
    this.messageCount = 0;
    this.lastSocketCheckAt = null;
    this.lastWatchdogRestartAt = 0;
    this.watchdogTimer = null;

    const initialHasCreds = hasSavedSession(this.sessionDir);
    this.state = {
      status: config.disableWhatsApp
        ? 'disabled'
        : this.isPrimary || initialHasCreds
          ? 'initializing'
          : 'available',
      qrRaw: null,
      qrDataUrl: null,
      qrUpdatedAt: null,
      pairingCode: null,
      pairingPhone: null,
      pairingUpdatedAt: null,
      user: null,
      waVersion: null,
      lastError: null,
      connectedAt: null
    };
  }

  getLabel() {
    return getSlotConfig(this.slotId).label;
  }

  isOccupied() {
    return this.state.status === 'connected';
  }

  isFreeToGrab() {
    return (
      this.state.status !== 'connected' &&
      !hasSavedSession(this.sessionDir) &&
      !this.state.pairingCode
    );
  }

  socketHealth() {
    const ws = this.sock?.ws;
    const readyState = typeof ws?.readyState === 'number' ? ws.readyState : null;
    const isOpen =
      typeof ws?.isOpen === 'boolean'
        ? ws.isOpen
        : readyState === null
          ? null
          : readyState === 1;
    return {
      hasSocket: Boolean(this.sock),
      isOpen,
      readyState,
      lastUpsertAt: this.lastUpsertAt,
      lastUpsertType: this.lastUpsertType,
      upsertCount: this.upsertCount,
      messageCount: this.messageCount,
      lastUpsertSummary: this.lastUpsertSummary,
      lastSocketCheckAt: this.lastSocketCheckAt
    };
  }

  /**
   * Reconnect WITHOUT logging the account out. Used by the dashboard
   * "Reconnect" button and by the health watchdog when the websocket dies
   * silently while state still says "connected".
   */
  async softRestart(reason = 'manual reconnect') {
    clearTimeout(this.reconnectTimer);
    this.reconnectAttempts = 0;
    logger.info('WA', `[${this.slotId.toUpperCase()}] Soft reconnect (${reason})...`);
    await this.start({ startAllCluster: false });
    return this.getPublicState();
  }

  checkSocketHealth() {
    this.lastSocketCheckAt = new Date().toISOString();
    if (this.isShuttingDown || this.state.status !== 'connected') return;
    const health = this.socketHealth();
    const closed =
      !health.hasSocket ||
      health.readyState === 2 ||
      health.readyState === 3 ||
      health.isOpen === false;

    if (!closed) return;
    // Rate-limit so a flapping socket cannot trigger a restart storm.
    if (Date.now() - this.lastWatchdogRestartAt < 90_000) return;
    this.lastWatchdogRestartAt = Date.now();
    this.state.status = 'reconnecting';
    this.state.lastError = 'Websocket dropped silently - auto-reconnecting';
    logger.warn(
      'WA',
      `[${this.slotId.toUpperCase()}] Websocket looks dead (open=${health.isOpen}, state=${health.readyState}) - reconnecting...`
    );
    this.softRestart('watchdog').catch((err) => {
      logger.error('WA', `[${this.slotId.toUpperCase()}] Watchdog reconnect failed: ${err.message}`);
    });
  }

  startWatchdog() {
    if (this.watchdogTimer) return;
    this.watchdogTimer = setInterval(() => this.checkSocketHealth(), 60_000);
    if (typeof this.watchdogTimer.unref === 'function') this.watchdogTimer.unref();
  }

  getPublicState({ maskUser = false } = {}) {
    const settings = getSettings();
    const slotCfg = getSlotConfig(this.slotId);
    const userObj = this.state.user
      ? {
          ...this.state.user,
          maskedNumber: maskPhoneForGrid(this.state.user.number),
          ...(maskUser
            ? {
                id: undefined,
                lid: undefined,
                number: maskPhoneForGrid(this.state.user.number)
              }
            : {})
        }
      : null;

    return {
      slotId: this.slotId,
      slotLabel: slotCfg.label,
      isPrimary: this.isPrimary,
      botName: slotCfg.botName || config.botName,
      ownerName: config.ownerName,
      version: config.version,
      status: this.state.status,
      occupied: this.state.status === 'connected',
      freeToGrab: this.isFreeToGrab(),
      hasQr: Boolean(this.state.qrDataUrl),
      qrDataUrl: this.state.qrDataUrl,
      qrUpdatedAt: this.state.qrUpdatedAt,
      pairingCode: this.state.pairingCode,
      pairingPhone: this.state.pairingPhone ? maskPhoneForGrid(this.state.pairingPhone) : null,
      pairingUpdatedAt: this.state.pairingUpdatedAt,
      hasSavedCreds: hasSavedSession(this.sessionDir),
      user: userObj,
      waVersion: this.state.waVersion,
      lastError: this.state.lastError,
      connectedAt: this.state.connectedAt,
      uptimeSeconds: Math.floor(process.uptime()),
      memoryMb: Number((process.memoryUsage().rss / 1024 / 1024).toFixed(1)),
      platform: config.platform,
      mode: slotCfg.mode || settings.mode,
      prefix: slotCfg.prefix || settings.prefix,
      multiPrefix: settings.multiPrefix,
      pushConfig: {
        tickedSubcategories: slotCfg.tickedSubcategories || [],
        autoPushEnabled: Boolean(slotCfg.autoPushEnabled),
        autoPushIntervalMins: Number(slotCfg.autoPushIntervalMins || 120),
        toStatus: slotCfg.toStatus !== false,
        toSelf: Boolean(slotCfg.toSelf),
        voice: slotCfg.voice || 'andrew'
      },
      freezeConfig: {
        selfFreeze: Boolean(slotCfg.selfFreeze),
        frozenUsersCount: Array.isArray(slotCfg.frozenUsers) ? slotCfg.frozenUsers.length : 0,
        frozenUsers: Array.isArray(slotCfg.frozenUsers) ? slotCfg.frozenUsers : []
      },
      socket: this.socketHealth()
    };
  }

  /**
   * TRUE OFFLINE freeze presence.
   *
   * Deliberately does NOT touch `isOnline` / `sendActiveReceipts` any more.
   * That global flag was the bug: an `inactive` receipt is still a *delivery*
   * receipt, so senders got ✓✓ while every other chat lost its ticks too.
   * Tick control now lives entirely in lib/freeze.js (receipt suppression).
   * Here we only keep the account visibly offline so no "online" badge leaks.
   */
  async syncFreezePresence() {
    if (!this.sock || this.state.status !== 'connected') return;
    await syncFreezePresence(this.sock).catch(() => {});
  }

  /**
   * Installs the single-grey-tick DM freeze shield.
   * Frozen DMs are decrypted locally and held; their <receipt> and <ack>
   * stanzas are never transmitted, so the sender stays on ✓ (never ✓✓).
   */
  attachFreezeInterceptor(sock) {
    if (!sock) return;
    if (this.freezeShield) {
      try {
        this.freezeShield.detach();
      } catch {}
      this.freezeShield = null;
    }

    this.freezeShield = attachFreezeInterceptor(sock, {
      slotId: this.slotId,
      getBotNumber: () => this.state.user?.number || extractNumber(this.state.user?.id) || ''
    });

    // Lifting a freeze must restore normal delivery for that chat.
    // (Handled in syncFreezePresence callers + explicit releaseChat calls.)
  }

  /** Release held/frozen DM receipts for one chat (or all) back to normal ✓✓. */
  async releaseFrozenChat(chatJid = '') {
    if (this.freezeShield?.releaseChat) {
      return this.freezeShield.releaseChat(chatJid).catch(() => 0);
    }
    return 0;
  }

  armIdleParkTimer() {
    clearTimeout(this.idleParkTimer);
    if (this.isPrimary) return;
    // Park unclaimed secondary slots after 5 minutes of inactivity so 512MB cloud RAM stays ultra-low
    this.idleParkTimer = setTimeout(() => {
      if (this.state.status !== 'connected' && !hasSavedSession(this.sessionDir)) {
        this.parkIdle();
      }
    }, 5 * 60 * 1000);
    if (typeof this.idleParkTimer.unref === 'function') this.idleParkTimer.unref();
  }

  parkIdle() {
    clearTimeout(this.reconnectTimer);
    clearTimeout(this.idleParkTimer);
    try {
      if (this.sock) {
        this.sock.ev.removeAllListeners();
        this.sock.ws?.close();
        this.sock = null;
      }
    } catch {}
    this.state.status = 'available';
    this.state.qrRaw = null;
    this.state.qrDataUrl = null;
    this.state.pairingCode = null;
  }

  syncTickAutoPushScheduler() {
    if (this.autoPushTimer) {
      clearInterval(this.autoPushTimer);
      this.autoPushTimer = null;
    }
    const slotCfg = getSlotConfig(this.slotId);
    const ticks = Array.isArray(slotCfg.tickedSubcategories) ? slotCfg.tickedSubcategories : [];
    if (!slotCfg.autoPushEnabled || ticks.length === 0) return;

    const mins = Math.max(15, Number(slotCfg.autoPushIntervalMins) || 120);
    this.autoPushTimer = setInterval(async () => {
      try {
        if (!this.sock || this.state.status !== 'connected') return;
        const freshCfg = getSlotConfig(this.slotId);
        const list = freshCfg.tickedSubcategories || [];
        if (!freshCfg.autoPushEnabled || list.length === 0) return;

        const chosenId = list[this.autoPushCursor % list.length];
        this.autoPushCursor = (this.autoPushCursor + 1) % list.length;

        const built = await buildSubcategoryContent(chosenId, {
          voice: freshCfg.voice || 'andrew',
          webUrl: config.links?.websiteUrl
        });
        const res = await dispatchSubcategoryItem(this.sock, built, {
          toStatus: freshCfg.toStatus !== false,
          toSelf: Boolean(freshCfg.toSelf),
          selfJid: this.state.user?.id || ''
        });
        logger.success(
          'TICK-PUSH',
          `[${this.slotId.toUpperCase()}] Auto-pushed "${res.title}" to ${res.recipientsCount} contact(s)`
        );
      } catch (err) {
        logger.warn('TICK-PUSH', `[${this.slotId.toUpperCase()}] Scheduled tick push skipped: ${err.message}`);
      }
    }, mins * 60 * 1000);

    if (typeof this.autoPushTimer.unref === 'function') this.autoPushTimer.unref();
  }

  async start({ startAllCluster = true } = {}) {
    if (this.isPrimary && startAllCluster && this.cluster) {
      // Boot saved client slots in background too
      this.cluster.startSavedSecondarySlots().catch((err) => {
        logger.warn('CLUSTER', `Secondary slot restore note: ${err.message}`);
      });
    }

    if (config.disableWhatsApp) {
      if (this.isPrimary) {
        logger.warn('BOT', 'DISABLE_WA_CONNECT=true — running Web Dashboard in standalone mode.');
      }
      this.state.status = 'disabled';
      return;
    }

    this.isShuttingDown = false;
    clearTimeout(this.reconnectTimer);
    fs.mkdirSync(this.sessionDir, { recursive: true });

    if (this.isPrimary) {
      hydrateSessionFromEnv(this.sessionDir, config.sessionId, false);
    }

    try {
      this.state.status = 'connecting';
      const { state: authState, saveCreds } = await useMultiFileAuthState(this.sessionDir);
      const version = await resolveSharedWaVersion();
      if (version) this.state.waVersion = version.join('.');

      if (this.sock) {
        try {
          this.sock.ev.removeAllListeners();
          this.sock.ws?.close();
        } catch {}
      }

      const sock = makeWASocket({
        ...(version ? { version } : {}),
        logger: baileysLogger,
        auth: {
          creds: authState.creds,
          keys: makeCacheableSignalKeyStore(authState.keys, baileysLogger)
        },
        browser: Browsers.ubuntu('Chrome'),
        printQRInTerminal: false,
        markOnlineOnConnect: false,
        generateHighQualityLinkPreview: true,
        syncFullHistory: false,
        msgRetryCounterCache,
        cachedGroupMetadata: async (jid) => groupCache.get(jid),
        getMessage: async (key) => {
          const cached = getCachedMessage(key?.remoteJid, key?.id);
          return cached?.message || undefined;
        }
      });

      sock.slotId = this.slotId;
      this.sock = sock;
      this.attachFreezeInterceptor(sock);
      this.armIdleParkTimer();
      this.startWatchdog();

      sock.ev.on('creds.update', saveCreds);

      sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          this.state.status = 'awaiting_scan';
          this.state.qrRaw = qr;
          this.state.qrUpdatedAt = new Date().toISOString();
          this.armIdleParkTimer();
          try {
            this.state.qrDataUrl = await QRCode.toDataURL(qr, {
              width: 340,
              margin: 2,
              color: { dark: '#0b0b0b', light: '#F5C400' }
            });
          } catch {
            this.state.qrDataUrl = null;
          }

          if (this.isPrimary && config.printQrInTerminal && !config.pairingNumber) {
            try {
              const termQr = await QRCode.toString(qr, { type: 'terminal', small: true });
              logger.info('QR', `[${this.slotId.toUpperCase()}] Scan QR in WhatsApp -> Linked Devices (or open Web Hub):`);
              console.log(termQr);
            } catch {}
          }

          if (this.isPrimary && config.pairingNumber && !authState.creds.registered && !this.autoPairTriggered) {
            this.autoPairTriggered = true;
            setTimeout(() => {
              this.requestPairing(config.pairingNumber, config.useCustomPairingCode).catch((err) => {
                logger.warn('PAIR', `Auto-pairing request failed: ${err.message}`);
              });
            }, 1500);
          }
        }

        if (connection === 'open') {
          clearTimeout(this.idleParkTimer);
          this.reconnectAttempts = 0;
          this.autoPairTriggered = false;
          this.state.status = 'connected';
          this.state.qrRaw = null;
          this.state.qrDataUrl = null;
          this.state.pairingCode = null;
          this.state.lastError = null;
          this.state.connectedAt = new Date().toISOString();

          const botJid = sock.user?.id ? jidNormalizedUser(sock.user.id) : '';
          this.state.user = {
            id: botJid,
            lid: sock.user?.lid || '',
            name: sock.user?.name || getSlotConfig(this.slotId).botName || config.botName,
            number: extractNumber(botJid)
          };

          logger.success(
            'WA',
            `[${this.slotId.toUpperCase()}] Connected as +${this.state.user.number} (${this.state.user.name})`
          );

          if (this.isPrimary) {
            syncAutoStatusScheduler(() => this.sock);
          }
          this.syncTickAutoPushScheduler();
          await this.syncFreezePresence();
          await this.sendWelcomeSessionNotice(sock, botJid);
        }

        if (connection === 'close') {
          const statusCode = new Boom(lastDisconnect?.error)?.output?.statusCode;
          const errMsg = lastDisconnect?.error?.message || `Code ${statusCode || 'unknown'}`;
          this.state.lastError = errMsg;

          if (this.isShuttingDown) {
            this.state.status = 'stopped';
            return;
          }

          if (statusCode === DisconnectReason.loggedOut || statusCode === 401) {
            logger.warn('WA', `[${this.slotId.toUpperCase()}] Session logged out. Clearing slot credentials...`);
            clearSessionDir(this.sessionDir);
            this.state.user = null;
            this.autoPairTriggered = false;
            if (this.isPrimary) {
              this.state.status = 'logged_out';
              this.scheduleReconnect(3000);
            } else {
              this.parkIdle();
            }
          } else if (!this.isPrimary && !hasSavedSession(this.sessionDir) && this.reconnectAttempts >= 3) {
            // Unclaimed secondary slot QR expired -> park cleanly into FREE state
            this.parkIdle();
          } else {
            // WhatsApp's client-version fence closes the handshake with
            // reason "405" (location atn/rva) and never sends a QR. Retrying
            // forever just hides the problem, so surface it in plain language.
            const reason = String(lastDisconnect?.error?.data?.reason || '');
            const location = String(lastDisconnect?.error?.data?.location || '');
            if (statusCode === 405 || reason === '405') {
              this.state.status = 'unsupported_version';
              this.state.lastError =
                `WhatsApp rejected the client version (405${location ? ` @ ${location}` : ''}). ` +
                `Bump WA_VERSION (currently ${this.state.waVersion || 'unknown'}) — e.g. WA_VERSION=2.3000.1090000000`;
              this.state.qrDataUrl = null;
              logger.error(
                'WA',
                `[${this.slotId.toUpperCase()}] ${this.state.lastError}`
              );
              // Slow retry so a transient fence change can still recover,
              // but loud enough that it is never a silent loop.
              this.scheduleReconnect(60000);
              return;
            }

            this.state.status = 'reconnecting';
            const delayMs = Math.min(30000, 2500 * Math.pow(1.4, Math.min(this.reconnectAttempts, 7)));
            this.reconnectAttempts += 1;
            logger.warn(
              'WA',
              `[${this.slotId.toUpperCase()}] Connection closed (${errMsg}). Reconnecting in ${(delayMs / 1000).toFixed(1)}s...`
            );
            this.scheduleReconnect(delayMs);
          }
        }
      });

      sock.ev.on('messages.upsert', (upsert) => {
        const msgs = Array.isArray(upsert?.messages) ? upsert.messages : [];
        this.lastUpsertAt = new Date().toISOString();
        this.lastUpsertType = upsert?.type || null;
        this.upsertCount += 1;
        this.messageCount += msgs.length;

        // One compact line per upsert so the dashboard proves whether the
        // linked device is actually receiving traffic (and why a command was
        // ignored). Text is truncated; media shows its type only.
        const first = msgs[0] || {};
        const jid = first.key?.remoteJid || '';
        const fromMe = Boolean(first.key?.fromMe);
        const type = first.message ? Object.keys(first.message)[0] : 'none';
        const text =
          (first.message?.conversation ||
            first.message?.extendedTextMessage?.text ||
            '').replace(/\s+/g, ' ').slice(0, 60);
        this.lastUpsertSummary = `${msgs.length}x ${upsert?.type || '-'} ${type} from=${jid || '-'} fromMe=${fromMe}${
          text ? ` text="${text}"` : ''
        }`;
        logger.info('MSG', `[${this.slotId.toUpperCase()}] ${this.lastUpsertSummary}`);

        handleMessagesUpsert(sock, upsert, this).catch((err) => {
          logger.error('UPSERT', `[${this.slotId.toUpperCase()}] ${err.message}`);
        });
      });

      sock.ev.on('group-participants.update', (update) => {
        handleGroupParticipantsUpdate(sock, update).catch((err) => {
          logger.warn('GROUP', err.message);
        });
      });

      sock.ev.on('groups.update', (updates) => {
        for (const u of updates || []) {
          if (u.id) groupCache.del(u.id);
        }
      });

      sock.ev.on('contacts.upsert', (contacts) => {
        for (const c of contacts || []) {
          const jid = c.phoneNumber || c.id;
          if (jid?.endsWith('@s.whatsapp.net')) registerContactJid(jid, this.slotId);
        }
      });
      sock.ev.on('contacts.update', (contacts) => {
        for (const c of contacts || []) {
          const jid = c.phoneNumber || c.id;
          if (jid?.endsWith('@s.whatsapp.net')) registerContactJid(jid, this.slotId);
        }
      });

      sock.ev.on('call', (calls) => {
        handleIncomingCalls(sock, calls).catch((err) => {
          logger.warn('CALL', err.message);
        });
      });
    } catch (err) {
      this.state.lastError = err.message;
      this.state.status = 'reconnecting';
      logger.error('BOT', `[${this.slotId.toUpperCase()}] Startup error: ${err.message}`);
      this.scheduleReconnect(5000);
    }
  }

  scheduleReconnect(delayMs) {
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => {
      if (!this.isShuttingDown) {
        this.start({ startAllCluster: false });
      }
    }, delayMs);
    if (typeof this.reconnectTimer.unref === 'function') {
      this.reconnectTimer.unref();
    }
  }

  async sendWelcomeSessionNotice(sock, botJid) {
    if (!botJid) return;
    const settings = getSettings();
    const slotCfg = getSlotConfig(this.slotId);

    // Only auto-apply owner DP/Bio on Primary Server unless explicitly requested on client slot
    if (this.isPrimary) {
      const dpMarkerPath = path.join(this.sessionDir, '.dp-applied');
      if (settings.autoSetBotDp && !fs.existsSync(dpMarkerPath)) {
        try {
          const dpBuf = await getBotDpBuffer('standard');
          if (dpBuf) {
            await updateWhatsAppDp(sock, botJid, dpBuf);
            fs.writeFileSync(dpMarkerPath, new Date().toISOString(), 'utf8');
          }
        } catch {}
      }

      if (settings.autoSetBio !== false) {
        const nameMarkerPath = path.join(this.sessionDir, '.name-extended-v2');
        const targetName = config.links.extendedName;
        const prevName = fs.existsSync(nameMarkerPath)
          ? fs.readFileSync(nameMarkerPath, 'utf8').trim()
          : '';
        if (prevName !== targetName) {
          try {
            await sock.updateProfileName(targetName);
            if (this.state.user) this.state.user.name = targetName;
            fs.writeFileSync(nameMarkerPath, targetName, 'utf8');
          } catch {}
        }

        const bioMarkerPath = path.join(this.sessionDir, '.bio-extended-v2');
        const desiredKey = settings.customBio || config.links.defaultBio;
        const prevKey = fs.existsSync(bioMarkerPath)
          ? fs.readFileSync(bioMarkerPath, 'utf8').trim()
          : '';
        if (prevKey !== desiredKey) {
          try {
            await this.applyBotBio(settings.customBio || '');
            fs.writeFileSync(bioMarkerPath, desiredKey, 'utf8');
          } catch {}
        }
      }
    }

    if (!config.sendSessionOnConnect) return;
    const markerPath = path.join(this.sessionDir, '.connect-notified');
    if (fs.existsSync(markerPath)) return;

    try {
      const sessionStr = exportSessionId(this.sessionDir);
      const dpBuf = await getBotDpBuffer('standard');
      const welcomeCaption =
        `✅ *${slotCfg.botName || config.botName} CONNECTED ON ${this.slotId.toUpperCase()}!*\n\n` +
        `├ *Server Slot:* ${slotCfg.label}\n` +
        `├ *Mode:* ${(slotCfg.mode || settings.mode).toUpperCase()}\n` +
        `├ *Prefix:* ${slotCfg.prefix || settings.prefix}\n` +
        `├ *Push Menu:* Send *${slotCfg.prefix || '.'}pushmenu*\n` +
        `└ *Full Menu:* Send *${slotCfg.prefix || '.'}menu*\n\n` +
        `_Your isolated multi-server slot is active 24/7! Portable SESSION_ID backup below:_`;

      if (dpBuf) {
        await sock.sendMessage(botJid, { image: dpBuf, caption: welcomeCaption });
      } else {
        await sock.sendMessage(botJid, { text: welcomeCaption });
      }
      if (sessionStr) {
        await sock.sendMessage(botJid, { text: sessionStr });
      }
      fs.writeFileSync(markerPath, new Date().toISOString(), 'utf8');
    } catch (err) {
      logger.warn('NOTIFY', `[${this.slotId.toUpperCase()}] Welcome DM skipped: ${err.message}`);
    }
  }

  async applyBotDp(customBuffer = null, { full = false } = {}) {
    if (!this.sock || this.state.status !== 'connected' || !this.state.user?.id) {
      throw new Error(`Link ${this.slotId.toUpperCase()} to WhatsApp first before applying the profile picture.`);
    }
    const buf = customBuffer || (await getBotDpBuffer('standard'));
    if (!buf) throw new Error('Bot DP image buffer not found.');
    await updateWhatsAppDp(this.sock, this.state.user.id, buf, { full });
    return true;
  }

  async applyProfileName(customName = '') {
    if (!this.sock || this.state.status !== 'connected') {
      throw new Error(`Link ${this.slotId.toUpperCase()} to WhatsApp first before updating profile name.`);
    }
    const styled = customName ? toBoldPreservingUrls(customName) : config.links.extendedName;
    await this.sock.updateProfileName(styled);
    if (this.state.user) this.state.user.name = styled;
    fs.writeFileSync(path.join(this.sessionDir, '.name-extended-v2'), styled, 'utf8');
    return styled;
  }

  async applyBotBio(customText = '') {
    if (!this.sock || this.state.status !== 'connected') {
      throw new Error(`Link ${this.slotId.toUpperCase()} to WhatsApp first before updating profile bio.`);
    }
    const rawCustom = String(customText || '').trim();
    if (rawCustom) {
      const boldBio = toBoldPreservingUrls(rawCustom);
      await this.sock.updateProfileStatus(boldBio);
      fs.writeFileSync(path.join(this.sessionDir, '.bio-applied'), boldBio, 'utf8');
      return boldBio;
    }
    const tiers = config.links.bioTiers || [config.links.defaultBio];
    let acceptedBio = tiers[0];
    for (const candidate of tiers) {
      try {
        await this.sock.updateProfileStatus(candidate);
        acceptedBio = candidate;
        break;
      } catch {}
    }
    fs.writeFileSync(path.join(this.sessionDir, '.bio-applied'), acceptedBio, 'utf8');
    return acceptedBio;
  }

  /**
   * Wake up an idle/available server slot so it generates a live scannable WhatsApp QR code.
   */
  async activateQrMode() {
    if (this.state.status === 'connected') {
      throw new Error(`${this.slotId.toUpperCase()} is already connected! Select a free server slot instead.`);
    }
    if (!this.sock || this.state.status === 'available' || this.state.status === 'stopped') {
      this.reconnectAttempts = 0;
      await this.start({ startAllCluster: false });
    }
    // Wait up to 6s for QR generation
    for (let i = 0; i < 15; i++) {
      if (this.state.qrDataUrl || this.state.status === 'connected') break;
      await new Promise((r) => setTimeout(r, 400));
    }
    return this.getPublicState();
  }

  /**
   * Request an 8-character WhatsApp Multi-Device Pairing Code on THIS server slot.
   */
  async requestPairing(rawPhone, useCustom = false) {
    const phone = cleanPhoneNumber(rawPhone);
    if (!phone || phone.length < 8 || phone.length > 16) {
      throw new Error('Enter a valid international phone number (e.g. 254712345678).');
    }

    if (this.state.status === 'connected') {
      throw new Error(
        `${this.slotId.toUpperCase()} is already occupied! Select an OPEN server slot so both accounts stay online.`
      );
    }

    if (hasSavedSession(this.sessionDir) && this.sock?.authState?.creds?.registered) {
      clearSessionDir(this.sessionDir);
      await this.start({ startAllCluster: false });
    } else if (!this.sock || this.state.status === 'available' || this.state.status === 'stopped') {
      this.reconnectAttempts = 0;
      await this.start({ startAllCluster: false });
    }

    for (let i = 0; i < 18; i++) {
      if (this.sock?.ws?.isOpen || this.state.qrRaw) break;
      await new Promise((r) => setTimeout(r, 400));
    }

    if (!this.sock) {
      throw new Error('Server slot socket is initializing. Please try again in 2 seconds.');
    }

    const customCode =
      useCustom && /^[0-9A-HJ-NP-TV-Z]{8}$/.test(config.customPairingCode)
        ? config.customPairingCode
        : undefined;

    const code = await this.sock.requestPairingCode(phone, customCode);
    const formatted = code?.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;

    this.state.pairingCode = formatted;
    this.state.pairingPhone = phone;
    this.state.pairingUpdatedAt = new Date().toISOString();
    this.armIdleParkTimer();

    logger.success('PAIRING', `[${this.slotId.toUpperCase()}] Pairing code for +${phone}: ${formatted}`);
    return { slotId: this.slotId, slotLabel: this.getLabel(), phone, code: formatted };
  }

  exportSlotSession() {
    return exportSessionId(this.sessionDir);
  }

  async importSession(sessionString) {
    const jsonText = decodeSessionString(sessionString);
    clearSessionDir(this.sessionDir);
    fs.mkdirSync(this.sessionDir, { recursive: true });
    fs.writeFileSync(path.join(this.sessionDir, 'creds.json'), jsonText, 'utf8');
    logger.success('SESSION', `[${this.slotId.toUpperCase()}] Imported TEXMEX-MD~ session; connecting...`);
    await this.restart();
    return true;
  }

  async resetSession() {
    try {
      if (this.sock && this.state.status === 'connected') {
        await this.sock.logout().catch(() => {});
      }
    } catch {}
    clearSessionDir(this.sessionDir);
    this.state.user = null;
    this.state.pairingCode = null;
    this.state.qrDataUrl = null;
    this.autoPairTriggered = false;
    if (this.isPrimary) {
      await this.restart();
    } else {
      this.parkIdle();
    }
  }

  async restart() {
    clearTimeout(this.reconnectTimer);
    try {
      if (this.sock) {
        this.sock.ev.removeAllListeners();
        this.sock.ws?.close();
        this.sock = null;
      }
    } catch {}
    await this.start({ startAllCluster: false });
  }

  async stop({ stopAllCluster = true } = {}) {
    if (this.isPrimary && stopAllCluster && this.cluster) {
      await this.cluster.stopAllSecondarySlots();
    }
    this.isShuttingDown = true;
    clearTimeout(this.reconnectTimer);
    clearTimeout(this.idleParkTimer);
    if (this.watchdogTimer) {
      clearInterval(this.watchdogTimer);
      this.watchdogTimer = null;
    }
    if (this.autoPushTimer) {
      clearInterval(this.autoPushTimer);
      this.autoPushTimer = null;
    }
    try {
      if (this.sock) {
        this.sock.ev.removeAllListeners();
        this.sock.ws?.close();
        this.sock = null;
      }
    } catch {}
    this.state.status = 'stopped';
  }
}

/**
 * Multi-Server Bot Cluster Manager:
 * Keeps numerous independent WhatsApp Bot Server Slots open simultaneously so
 * clients & members can grab their own server without ever logging out +254715442684 or other users!
 */
class TexmexClusterManager {
  constructor() {
    this.slots = new Map();
    this.clusterDir = path.join(config.sessionDir, 'cluster');
    fs.mkdirSync(this.clusterDir, { recursive: true });

    // Slot 1 = Primary Core (uses root config.sessionDir for 100% compatibility with existing sessions)
    const primary = new TexmexBotEngine({
      slotId: 'srv-1',
      sessionDir: config.sessionDir,
      isPrimary: true
    });
    primary.cluster = this;
    this.slots.set('srv-1', primary);
    this.primary = primary;

    // Discover any previously saved slots > DEFAULT_OPEN_SERVERS
    let highestSlotNum = DEFAULT_OPEN_SERVERS;
    try {
      for (const entry of fs.readdirSync(this.clusterDir, { withFileTypes: true })) {
        if (entry.isDirectory() && /^srv-\d+$/i.test(entry.name)) {
          const n = Number(entry.name.split('-')[1]);
          if (n > highestSlotNum && n <= MAX_CLUSTER_SERVERS) highestSlotNum = n;
        }
      }
      for (const id of getSavedSlotIds()) {
        if (/^srv-\d+$/i.test(id)) {
          const n = Number(id.split('-')[1]);
          if (n > highestSlotNum && n <= MAX_CLUSTER_SERVERS) highestSlotNum = n;
        }
      }
    } catch {}

    // Pre-open SRV-02 .. SRV-10 (or highestSlotNum) in zero-RAM "available" state
    for (let i = 2; i <= highestSlotNum; i++) {
      this.ensureSlot(`srv-${i}`);
    }
  }

  ensureSlot(slotId) {
    const cleanId = String(slotId || 'srv-1').toLowerCase().trim();
    if (this.slots.has(cleanId)) return this.slots.get(cleanId);

    const num = Number(cleanId.replace(/[^0-9]/g, ''));
    if (!num || num < 1 || num > MAX_CLUSTER_SERVERS) {
      throw new Error(`Invalid server slot ID (allowed srv-1 through srv-${MAX_CLUSTER_SERVERS}).`);
    }
    const slotDir = num === 1 ? config.sessionDir : path.join(this.clusterDir, `srv-${num}`);
    const engine = new TexmexBotEngine({
      slotId: `srv-${num}`,
      sessionDir: slotDir,
      isPrimary: num === 1
    });
    engine.cluster = this;
    getSlotConfig(`srv-${num}`);
    this.slots.set(`srv-${num}`, engine);
    return engine;
  }

  getSlot(slotId) {
    if (!slotId) return this.primary;
    const cleanId = String(slotId).toLowerCase().trim();
    return this.slots.get(cleanId) || null;
  }

  spawnNewSlot(customLabel = '') {
    if (this.slots.size >= MAX_CLUSTER_SERVERS) {
      throw new Error(`Maximum cluster limit (${MAX_CLUSTER_SERVERS} servers) reached.`);
    }
    let nextNum = 2;
    while (this.slots.has(`srv-${nextNum}`)) nextNum++;
    const slotId = `srv-${nextNum}`;
    const engine = this.ensureSlot(slotId);
    if (customLabel && String(customLabel).trim()) {
      updateSlotConfig(slotId, {
        label: `SRV-${String(nextNum).padStart(2, '0')} // ${String(customLabel).trim().toUpperCase().slice(0, 24)}`
      });
    }
    logger.success('CLUSTER', `Opened new client bot server slot: ${slotId.toUpperCase()}`);
    return engine;
  }

  findOrSpawnFreeSlot(preferredSlotId = '') {
    if (preferredSlotId && preferredSlotId !== 'auto') {
      const pref = this.getSlot(preferredSlotId);
      if (pref && pref.state.status !== 'connected') {
        return { engine: pref, autoAssigned: false };
      }
    }
    // Prefer completely clean available secondary slots first (SRV-02..SRV-10+) so SRV-01 stays dedicated if desired, or any free slot
    for (const [id, eng] of this.slots.entries()) {
      if (id !== 'srv-1' && eng.isFreeToGrab()) {
        return { engine: eng, autoAssigned: Boolean(preferredSlotId && preferredSlotId !== id) };
      }
    }
    for (const [id, eng] of this.slots.entries()) {
      if (eng.state.status !== 'connected' && !hasSavedSession(eng.sessionDir)) {
        return { engine: eng, autoAssigned: Boolean(preferredSlotId && preferredSlotId !== id) };
      }
    }
    const spawned = this.spawnNewSlot();
    return { engine: spawned, autoAssigned: true };
  }

  async requestPairingSmart({ slotId = 'auto', phone, useCustom = false, autoAssignFree = true }) {
    let target = slotId && slotId !== 'auto' ? this.getSlot(slotId) : null;
    let autoAssigned = false;

    // If requested slot is already connected (e.g. +254715442684 on SRV-01), NEVER block or log out — auto-grab free server!
    if (!target || target.state.status === 'connected') {
      if (!autoAssignFree && target?.state.status === 'connected') {
        throw new Error(`${target.slotId.toUpperCase()} is occupied. Pick a free server slot.`);
      }
      const picked = this.findOrSpawnFreeSlot(slotId);
      target = picked.engine;
      autoAssigned = picked.autoAssigned || slotId === 'auto';
    }

    const res = await target.requestPairing(phone, useCustom);
    return { ...res, autoAssigned };
  }

  getClusterOverview({ maskNumbers = true } = {}) {
    const servers = Array.from(this.slots.values()).map((eng) =>
      eng.getPublicState({ maskUser: maskNumbers })
    );
    const connectedCount = servers.filter((s) => s.status === 'connected').length;
    const freeCount = servers.filter((s) => s.status !== 'connected').length;
    return {
      totalServers: servers.length,
      maxServers: MAX_CLUSTER_SERVERS,
      connectedCount,
      freeCount,
      servers
    };
  }

  async startSavedSecondarySlots() {
    for (const [id, eng] of this.slots.entries()) {
      if (id === 'srv-1') continue;
      if (hasSavedSession(eng.sessionDir)) {
        logger.info('CLUSTER', `Restoring saved client session on ${id.toUpperCase()}...`);
        eng.start({ startAllCluster: false }).catch((err) => {
          logger.warn('CLUSTER', `[${id.toUpperCase()}] Restore error: ${err.message}`);
        });
        await new Promise((r) => setTimeout(r, 600));
      } else {
        eng.syncTickAutoPushScheduler();
      }
    }
  }

  async stopAllSecondarySlots() {
    for (const [id, eng] of this.slots.entries()) {
      if (id === 'srv-1') continue;
      await eng.stop({ stopAllCluster: false }).catch(() => {});
    }
  }
}

export const botCluster = new TexmexClusterManager();
export const botEngine = botCluster.primary;
export default botEngine;
