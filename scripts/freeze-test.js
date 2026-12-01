/**
 * TEXMEX-MD — Freeze engine integration test
 * Proves single-grey-tick (✓) behaviour by asserting NO receipt/ack stanza
 * is ever transmitted for a frozen DM, and that ✓✓ is restored afterwards.
 */
import { EventEmitter } from 'node:events';
import assert from 'node:assert/strict';

import { attachFreezeInterceptor, classifyInboundDm } from '../lib/freeze.js';
import { setSelfFreeze, addFrozenUser, removeFrozenUser, isFrozenDm } from '../lib/store.js';

const SLOT = 'srv-test-tick';

const settle = () => new Promise((r) => setTimeout(r, 25));

const makeSock = () => {
  const ws = new EventEmitter();
  const ev = new EventEmitter();
  return {
    user: { id: '254715442684:1@s.whatsapp.net', lid: '998877@lid', name: 'TEXMEX' },
    ws,
    ev,
    signalRepository: null,
    socketSentStanzas: [], // every frame that leaves the socket
    sendNode: async function (node) {
      this.socketSentStanzas.push(node);
    }
  };
};

async function run() {
  console.log('🧪 Freeze engine (single grey tick) integration test\n');
  setSelfFreeze(SLOT, false);
  removeFrozenUser(SLOT, 'all');

  const sock = makeSock();

  // Simulate Baileys' own handler (this is what sends receipt + ack)
  const baileysHandleMessage = async (stanza) => {
    await sock.sendNode({ tag: 'receipt', attrs: { id: stanza.attrs.id, type: 'inactive' } });
    await sock.sendNode({ tag: 'ack', attrs: { id: stanza.attrs.id, class: 'message' } });
  };
  sock.ws.on('CB:message', baileysHandleMessage);

  const shield = attachFreezeInterceptor(sock, {
    slotId: SLOT,
    getBotNumber: () => '254715442684'
  });

  // ── 1. Classification: DMs only ───────────────────────────────────────────
  assert.ok(classifyInboundDm(sock, { attrs: { from: '254700112233@s.whatsapp.net', id: 'x' } }), 'DM must classify as inbound');
  assert.equal(classifyInboundDm(sock, { attrs: { from: '1203630499999@g.us', id: 'x' } }), null, 'Group must never classify as DM');
  assert.equal(classifyInboundDm(sock, { attrs: { from: 'status@broadcast', id: 'x' } }), null, 'Status must never classify');
  assert.equal(classifyInboundDm(sock, { attrs: { from: '254700@s.whatsapp.net', participant: '2547@s.whatsapp.net', id: 'x' } }), null, 'participant => group traffic');
  console.log('✅ 1/6 Groups, channels, status and group-participant frames are structurally excluded');

  // ── 1b. Owner's own echoes / self-chat must NEVER be frozen ───────────────
  setSelfFreeze(SLOT, true);
  sock.socketSentStanzas.length = 0;
  sock.ws.emit('CB:message', {
    tag: 'message',
    attrs: { from: '254715442684@s.whatsapp.net', recipient: '254700112233@s.whatsapp.net', id: 'OWN_ECHO_1' }
  });
  await settle();
  assert.equal(sock.socketSentStanzas.length, 2, "Owner's own fromMe echo must pass through even during self-freeze");
  setSelfFreeze(SLOT, false);
  console.log("✅ 1b/6 Owner's own device echo is never swallowed by self-freeze");

  // ── 2. FREEZE OFF => normal ✓✓ (receipt + ack do leave) ───────────────────
  sock.socketSentStanzas.length = 0;
  sock.ws.emit('CB:message', { tag: 'message', attrs: { from: '254700112233@s.whatsapp.net', id: 'DM_OFF_1' } });
  await settle();
  assert.equal(sock.socketSentStanzas.length, 2, `Unfrozen DM must send receipt+ack (got ${sock.socketSentStanzas.length})`);
  assert.equal(sock.socketSentStanzas[0].tag, 'receipt');
  console.log('✅ 2/6 Unfrozen DM transmits receipt+ack  →  sender sees ✓✓ (normal delivery)');

  // ── 3. SELF FREEZE ON => NO receipt, NO ack => stays ✓ ────────────────────
  setSelfFreeze(SLOT, true);
  assert.equal(isFrozenDm(SLOT, { chatJid: '254700112233@s.whatsapp.net', botNumber: '254715442684' }).frozen, true);

  sock.socketSentStanzas.length = 0;
  sock.ws.emit('CB:message', { tag: 'message', attrs: { from: '254700112233@s.whatsapp.net', id: 'DM_FROZEN_1' } });
  await settle();

  const receiptSent = sock.socketSentStanzas.filter((n) => n.tag === 'receipt');
  const ackSent = sock.socketSentStanzas.filter((n) => n.tag === 'ack');
  assert.equal(receiptSent.length, 0, 'FROZEN: no <receipt> may leave the socket (else sender gets ✓✓)');
  assert.equal(ackSent.length, 0, 'FROZEN: no <ack class=message> may leave the socket');
  console.log('✅ 3/6 Frozen DM transmits ZERO receipts/acks  →  sender locked to single grey tick ✓');
  console.log('      (the old code sent type="inactive" — still a DELIVERY receipt, hence ✓✓)');

  // ── 4. GROUPS still deliver normally while self-freeze is ON ──────────────
  sock.socketSentStanzas.length = 0;
  sock.ws.emit('CB:message', {
    tag: 'message',
    attrs: { from: '1203630499999@g.us', participant: '254700112233@s.whatsapp.net', id: 'GRP_1' }
  });
  await settle();
  assert.equal(sock.socketSentStanzas.length, 2, 'Groups must ALWAYS receive normal receipt+ack, even while frozen');
  console.log('✅ 4/6 Groups keep normal delivery while freeze is active (never frozen)');

  // ── 5. Non-frozen user still gets ✓✓ while freeze is active ───────────────
  setSelfFreeze(SLOT, false);
  addFrozenUser(SLOT, { number: '254799887766' });

  sock.socketSentStanzas.length = 0;
  sock.ws.emit('CB:message', { tag: 'message', attrs: { from: '254711111111@s.whatsapp.net', id: 'DM_OTHER_1' } });
  await settle();
  assert.equal(sock.socketSentStanzas.length, 2, 'Non-frozen user must still receive normal ✓✓');

  sock.socketSentStanzas.length = 0;
  sock.ws.emit('CB:message', { tag: 'message', attrs: { from: '254799887766@s.whatsapp.net', id: 'DM_TARGET_1' } });
  await settle();
  assert.equal(sock.socketSentStanzas.length, 0, 'Specifically-frozen user must stay on single grey tick ✓');
  console.log('✅ 5/6 Per-user freeze is isolated: target stays ✓ while everyone else keeps ✓✓');

  // ── 6. LID addressing (Baileys v7) also freezes ───────────────────────────
  sock.socketSentStanzas.length = 0;
  sock.ws.emit('CB:message', {
    tag: 'message',
    attrs: { from: '55443322@lid', sender_pn: '254799887766@s.whatsapp.net', id: 'LID_FRZ_1' }
  });
  await settle();
  assert.equal(sock.socketSentStanzas.length, 0, 'LID-addressed frozen DM must also stay on single grey tick ✓');
  console.log('✅ 6/6 LID↔PN mapping freezes the same person across both address forms');

  // ── Release restores ✓✓ ───────────────────────────────────────────────────
  removeFrozenUser(SLOT, 'all');
  sock.socketSentStanzas.length = 0;
  sock.ws.emit('CB:message', { tag: 'message', attrs: { from: '254799887766@s.whatsapp.net', id: 'DM_AFTER_UNFREEZE' } });
  await settle();
  assert.equal(sock.socketSentStanzas.length, 2, 'After unfreeze, delivery receipts must resume (✓✓)');
  console.log('✅ Unfreeze restores normal ✓✓ delivery');

  shield.detach();
  setSelfFreeze(SLOT, false);
  removeFrozenUser(SLOT, 'all');

  console.log('\n🎉 FREEZE ENGINE VERIFIED — sender sees single grey tick ✓ while frozen, ✓✓ when released\n');
}

run().catch((err) => {
  console.error('❌ Freeze test failed:', err.message);
  process.exit(1);
});
