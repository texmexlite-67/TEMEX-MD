/**
 * TEXMEX-MD — TRUE OFFLINE DM FREEZE ENGINE  ❄️  (single grey tick ✓)
 * ============================================================================
 *
 * GOAL
 *   While freeze is ACTIVE, a frozen sender must see the bot as OFFLINE /
 *   BLOCKED even though the bot is fully online and reading.
 *
 *     sender sees:   ✓          single grey tick  ("sent, not delivered")
 *     sender sees:   ✗ ✓✓       NEVER
 *     sender sees:   ✗ ✓✓ blue  NEVER
 *
 *   The message itself must still "patch in" — the bot keeps the content.
 *
 * ── WHY THE PREVIOUS APPROACH DID THE OPPOSITE ─────────────────────────────
 * The old code flipped Baileys' `isOnline` to false, expecting a single tick:
 *
 *     sock.ev.emit('connection.update', { isOnline: false })
 *
 *   That drives this branch in @whiskeysockets/baileys@7.0.0-rc14
 *   (lib/Socket/messages-recv.js, handleMessage ~L1405-1420):
 *
 *     else if (!sendActiveReceipts) { type = 'inactive' }
 *     acked = true
 *     await sendReceipt(msg.key.remoteJid, participant, [msg.key.id], type)
 *
 *   Two fatal problems:
 *
 *   1. `type="inactive"` is STILL A DELIVERY RECEIPT. WhatsApp marks the
 *      message delivered when it arrives — the sender gets ✓✓ regardless.
 *      "inactive" only means "delivered, but I'm not at my screen".
 *
 *   2. `isOnline` is a GLOBAL socket flag. Turning it off to freeze one
 *      person also suppressed normal ✓✓ for everybody else. Per-user
 *      freeze simply cannot be expressed that way.
 *
 *   Also: `sendReceipt` / `sendNode` / `sendMessageAck` are destructured
 *   BY VALUE when the socket is built, so patching `sock.sendReceipt` or
 *   `sock.sendNode` afterwards has no effect on incoming-message receipts.
 *
 * ── HOW THIS WORKS ─────────────────────────────────────────────────────────
 * WhatsApp only advances the tick because our device sends a `<receipt>`
 * (and a transport `<ack class="message">`). Withhold both and the server
 * never learns we received it — it keeps retrying and the sender sits on a
 * single grey tick, exactly like a powered-off phone or a hard block.
 *
 * So we intercept the raw `CB:message` frame and, for a frozen 1:1 DM:
 *   • decrypt locally (message is preserved / "patches in"),
 *   • suppress the frame so handleMessage never runs,
 *   • therefore no `<receipt>` and no `<ack>` ever leave the socket.
 *
 * Delivery is restored per-chat the moment the freeze is lifted.
 *
 * Groups (@g.us), channels (@newsletter) and status@broadcast are NEVER
 * frozen — they always behave normally.
 * ============================================================================
 */

import {
  proto,
  decryptMessageNode,
  cleanMessage,
  isJidGroup,
  isJidStatusBroadcast,
  isJidNewsletter
} from '@whiskeysockets/baileys';

import { logger } from './logger.js';
import { isFrozenDm, recordLidPnMapping, queueFrozenMessageKey } from './store.js';

/** Servers that are never eligible for DM freeze. */
const EXCLUDED_SERVERS = ['@g.us', '@newsletter', '@broadcast'];

const userPart = (jid = '') => String(jid).split(':')[0].split('@')[0];

/** Collect LID↔PN alternates Baileys v7 attaches to the envelope. */
function readSenderAlternates(attrs = {}) {
  return [
    attrs.sender_pn,
    attrs.participant_pn,
    attrs.peer_recipient_pn,
    attrs.sender_lid,
    attrs.participant_lid,
    attrs.peer_recipient_lid,
    attrs.recipient_pn,
    attrs.recipient_lid
  ].filter(Boolean);
}

/**
 * Decide whether a raw stanza is a plain inbound 1:1 chat message.
 * @returns {{from:string, attrs:object}|null}
 */
export function classifyInboundDm(sock, stanza) {
  const attrs = stanza?.attrs || {};
  const from = attrs.from || '';
  if (!from) return null;

  // Groups / channels / status are structurally excluded.
  if (isJidGroup(from) || isJidStatusBroadcast(from) || isJidNewsletter(from)) return null;
  if (EXCLUDED_SERVERS.some((suffix) => from.endsWith(suffix))) return null;

  // A participant attribute means group/community traffic.
  if (attrs.participant) return null;

  const me = sock?.user;
  if (!me?.id) return null;

  const myUsers = [me.id, me.lid].filter(Boolean).map(userPart);
  if (myUsers.includes(userPart(from))) return null; // our own echo

  // `recipient` present => addressed outward, i.e. our own other-device / sync traffic.
  if (attrs.recipient && myUsers.includes(userPart(attrs.recipient))) return null;

  return { from, attrs };
}

/**
 * Decrypt a stanza locally under Baileys' message mutex so the Signal
 * ratchet stays healthy. Used to keep the message content while dropping
 * every receipt on the floor.
 */
async function decryptUnderMutex(sock, stanza) {
  const me = sock?.user;
  if (!me?.id || !sock?.signalRepository) return null;

  const run = async () => {
    const { fullMessage, decrypt } = decryptMessageNode(
      stanza,
      me.id,
      me.lid || '',
      sock.signalRepository,
      logger
    );
    await decrypt();
    if (!fullMessage?.message) return null;
    cleanMessage(fullMessage, me.id, me.lid || '');
    return fullMessage;
  };

  try {
    if (sock.messageMutex?.mutex) return await sock.messageMutex.mutex(run);
    return await run();
  } catch (err) {
    logger.warn?.('FREEZE', `quiet decrypt skipped: ${err?.message || err}`);
    return null;
  }
}

/**
 * Attach the freeze shield to a live socket.
 *
 * @param {import('@whiskeysockets/baileys').WASocket} sock
 * @param {{ slotId?: string, getBotNumber?: () => string }} ctx
 */
export function attachFreezeInterceptor(sock, ctx = {}) {
  const slotId = ctx.slotId || sock?.slotId || 'srv-1';
  const getBotNumber =
    typeof ctx.getBotNumber === 'function' ? ctx.getBotNumber : () => '';

  /** chatJid -> Map(msgId -> { key, stanza, at }) — held while frozen. */
  const held = new Map();
  const stats = { suppressed: 0, released: 0, decrypted: 0 };

  if (!sock?.ws || typeof sock.ws.emit !== 'function') {
    return {
      detach() {},
      releaseChat: async () => 0,
      isHolding: () => false,
      stats
    };
  }

  const holdMessage = (chatJid, msg, stanza) => {
    const id = msg?.key?.id;
    if (!id) return;
    if (!held.has(chatJid)) held.set(chatJid, new Map());
    const bucket = held.get(chatJid);
    if (bucket.has(id)) return; // server retry of a message we already hold
    bucket.set(id, { key: msg.key, stanza, at: Date.now() });
    if (bucket.size > 300) {
      const oldest = bucket.keys().next().value;
      bucket.delete(oldest);
    }
    queueFrozenMessageKey(slotId, chatJid, msg.key);
  };

  /**
   * Wrapping `ws.emit` is the ONLY deterministic way to stop sibling
   * listeners: EventEmitter runs every listener regardless of what a
   * prepended one returns. For a frozen DM we simply never deliver the
   * `CB:message` event to Baileys' own handler.
   */
  const originalEmit = sock.ws.emit.bind(sock.ws);

  sock.ws.emit = function patchedEmit(eventName, ...args) {
    if (eventName !== 'CB:message') {
      return originalEmit(eventName, ...args);
    }

    const stanza = args[0];
    try {
      if (stanza && stanza.tag === 'message' && !stanza.__texmexFrozenHandled) {
        const dm = classifyInboundDm(sock, stanza);
        if (dm) {
          const alts = readSenderAlternates(dm.attrs);
          for (const alt of alts) recordLidPnMapping(dm.from, alt);

          const verdict = isFrozenDm(slotId, {
            chatJid: dm.from,
            senderJid: dm.from,
            senderAlt: alts[0] || '',
            participantPn: dm.attrs.sender_pn || dm.attrs.participant_pn || '',
            isGroup: false,
            botNumber: getBotNumber()
          });

          if (verdict.frozen) {
            stanza.__texmexFrozenHandled = true;
            stats.suppressed += 1;

            // Keep the content, drop every receipt.
            void (async () => {
              const msg = await decryptUnderMutex(sock, stanza);
              if (!msg?.key?.id) return;
              stats.decrypted += 1;
              const chatJid = msg.key.remoteJid || dm.from;
              holdMessage(chatJid, msg, stanza);

              // Let the bot's own pipeline see it (owner visibility), but
              // never ack it upstream so the tick cannot progress.
              try {
                sock.ev?.emit?.('messages.upsert', { messages: [msg], type: 'notify' });
              } catch {}

              logger.info?.(
                'FREEZE',
                `[${slotId}] held DM ${msg.key.id} from ${chatJid} — sender locked to single grey tick ✓`
              );
            })();

            // Swallow the frame: no receipt, no ack, no tick.
            return true;
          }
        }
      }
    } catch (err) {
      logger.warn?.('FREEZE', `shield error, passing frame through: ${err?.message || err}`);
    }

    return originalEmit(eventName, ...args);
  };

  /**
   * Release held messages for a chat so normal delivery (✓✓) resumes.
   * Called when a freeze is lifted — NOT on chat open, because a blocked /
   * offline contact must never receive a tick.
   */
  const releaseChat = async (chatJid = '') => {
    const targets = chatJid ? [chatJid] : [...held.keys()];
    let released = 0;

    for (const jid of targets) {
      const bucket = held.get(jid);
      if (!bucket?.size) continue;
      held.delete(jid);

      for (const { stanza } of bucket.values()) {
        try {
          delete stanza.__texmexFrozenHandled;
          originalEmit('CB:message', stanza); // real handler => real receipt
          released += 1;
        } catch (err) {
          logger.warn?.('FREEZE', `release skipped: ${err?.message || err}`);
        }
      }
    }

    stats.released += released;
    return released;
  };

  return {
    detach() {
      try {
        sock.ws.emit = originalEmit;
      } catch {}
      held.clear();
    },
    releaseChat,
    isHolding: (jid) => (jid ? Boolean(held.get(jid)?.size) : held.size > 0),
    heldCount: () => [...held.values()].reduce((n, b) => n + b.size, 0),
    stats
  };
}

/**
 * Keep the bot visibly offline at the presence level.
 * This is cosmetic reinforcement only — the real tick control is the
 * withheld receipt in attachFreezeInterceptor().
 */
export async function syncFreezePresence(sock) {
  if (!sock || typeof sock.sendPresenceUpdate !== 'function') return;
  try {
    await sock.sendPresenceUpdate('unavailable', undefined);
  } catch {}
}
