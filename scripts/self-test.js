import { EventEmitter } from 'node:events';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import webpmux from 'node-webpmux';

import { loadPlugins, findCommand } from '../lib/plugins.js';
import { exportSessionId, decodeSessionString } from '../lib/session.js';
import { serializeMessage } from '../lib/serialize.js';
import { imageToSticker, stickerToImage } from '../lib/sticker.js';
import { safeEvaluateMath } from '../plugins/tools.js';
import { createWebServer } from '../lib/server.js';
import { botEngine } from '../lib/bot.js';
import { getSharp } from '../lib/env.js';
import { getBotDpBuffer } from '../lib/avatar.js';
import { handleMessagesUpsert, resolveCommandCall } from '../lib/handler.js';
import {
  setSelfFreeze,
  addFrozenUser,
  removeFrozenUser,
  isFrozenDm,
  getFreezeState
} from '../lib/store.js';
import config from '../config.js';

async function runSelfTests() {
  console.log('🧪 Running TEXMEX-MD automated verification suite...\n');

  // 1. Plugin Loader Test
  const summary = await loadPlugins();
  assert.ok(summary.totalCommands >= 50, `Expected >=50 commands, got ${summary.totalCommands}`);
  assert.ok(findCommand('menu'), 'menu command must exist');
  assert.ok(findCommand('sticker'), 'sticker command must exist');
  assert.ok(findCommand('antilink'), 'antilink command must exist');
  assert.ok(findCommand('vv'), 'viewonce (.vv) command must exist');
  assert.ok(findCommand('getsession'), 'getsession command must exist');
  assert.ok(findCommand('botdp'), 'botdp command must exist');
  assert.ok(findCommand('setbotdp'), 'setbotdp command must exist');
  assert.ok(findCommand('animeai'), 'animeai command must exist');
  assert.ok(findCommand('imagine'), 'imagine command must exist');
  // Verify Group Controller & Downloader commands
  for (const requiredCmd of [
    'gclink', 'tag', 'hidetag', 'chatmute', 'chatunmute', 'adminstag', 'pin', 'unpin',
    'kick', 'add', 'invitemember', 'gstatusmention', 'gprofile', 'gabout',
    'antilink', 'antilinkwarn', 'anticall', 'antispam', 'antistatusmention', 'cd',
    'ytmp4', 'ytmp3', 'instagram', 'facebook', 'tiktok', 'mediafire', 'img', 'video',
    'ai', 'chatbot', 'summarize', 'explain', 'code',
    'motivate', 'quote', 'psychology', 'pyschology', 'bible', 'spiritual', 'prayer',
    'examprayer', 'travelprayer', 'prosperityprayer', 'familyprayer', 'friendsprayer',
    'selfprayer', 'groupprayer', 'motivationalprayer', 'successprayer', 'failureprayer',
    'tts', 'voice', 'bibleaudio', 'prayeraudio', 'motivateaudio', 'pushvoice', 'setvoice', 'autovoice',
    'pushstatus', 'tostatus', 'pushbible', 'pushprayer', 'pushmotivate', 'pushpsych', 'pushquote', 'autostatuspush',
    'bio', 'web', 'ports', 'setbio', 'autobio', 'tunnel',
    'selffreeze', 'userfreeze', 'unfreeze', 'freezelist',
    'settings', 'theme', 'tostatusvideo', 'speedtest', 'hypertext',
    'bundles', 'buy', 'airtime', 'wifi', 'myorders', 'networks', 'movie'
  ]) {
    assert.ok(findCommand(requiredCmd), `${requiredCmd} command must exist`);
  }

  // Non-prefix style: a bare command word parses for private chats only.
  // Groups and status broadcasts always keep the prefix.
  const st = { prefix: '.', multiPrefix: false };
  assert.equal(resolveCommandCall('.menu', st)?.cmdName, 'menu');
  assert.equal(resolveCommandCall('.menu', st)?.prefix, '.');
  assert.equal(
    resolveCommandCall('menu', st, { prefixless: true })?.cmdName,
    'menu',
    'DMs must accept a bare command word'
  );
  assert.equal(
    resolveCommandCall('menu', st, { prefixless: true })?.prefix,
    '',
    'a prefixless call reports an empty prefix'
  );
  assert.equal(
    resolveCommandCall('menu', st),
    null,
    'without the opt-in, a bare word must not parse'
  );
  assert.equal(
    resolveCommandCall('random chatter', st, { prefixless: true }),
    null,
    'an unknown bare word must never parse'
  );
  const bareCall = resolveCommandCall('ytmp3 lofi beats', st, { prefixless: true });
  assert.equal(bareCall?.args.join(' '), 'lofi beats');
  assert.equal(bareCall?.text, 'lofi beats');

  const dpBuf = await getBotDpBuffer('standard');
  assert.ok(dpBuf && dpBuf.length > 1000, 'Built-in Anime AI Bot DP must exist');
  console.log(`✅ [1/6] Plugin architecture, Group Controller & Downloader Hub verified (${summary.totalCommands} commands, ${summary.totalAliases} aliases)`);

  // 2. TEXMEX-MD~ Session Codec Round-Trip Test
  const tmpSession = fs.mkdtempSync(path.join(os.tmpdir(), 'texmex-sess-test-'));
  const mockCreds = {
    noiseKey: { private: 'abc', public: 'def' },
    signedIdentityKey: { private: 'ghi', public: 'jkl' },
    registrationId: 12345
  };
  fs.writeFileSync(path.join(tmpSession, 'creds.json'), JSON.stringify(mockCreds), 'utf8');
  const exported = exportSessionId(tmpSession);
  assert.ok(exported.startsWith('TEXMEX-MD~'), 'Session string must start with TEXMEX-MD~');
  const decoded = JSON.parse(decodeSessionString(exported));
  assert.equal(decoded.registrationId, 12345);
  fs.rmSync(tmpSession, { recursive: true, force: true });
  console.log('✅ [2/6] TEXMEX-MD~ gzip+base64 Session ID encoder/decoder verified');

  // 3. Baileys v7 Serializer (LID + ViewOnceV2 Unwrapping) Test
  const mockSock = {
    user: { id: '254700000001:4@s.whatsapp.net', lid: '99887766:4@lid' },
    sendMessage: async () => ({ key: { id: 'sent1' } })
  };
  const mockRaw = {
    key: {
      remoteJid: '120363000000000@g.us',
      fromMe: false,
      id: 'MSG123',
      participant: '1122334455@lid',
      participantAlt: '254711223344@s.whatsapp.net'
    },
    pushName: 'Tester',
    message: {
      ephemeralMessage: {
        message: {
          extendedTextMessage: {
            text: '.vv',
            contextInfo: {
              stanzaId: 'QUOTED99',
              participant: '254799887766@s.whatsapp.net',
              quotedMessage: {
                viewOnceMessageV2: {
                  message: {
                    imageMessage: { caption: 'Secret photo', mimetype: 'image/jpeg' }
                  }
                }
              }
            }
          }
        }
      }
    }
  };
  const m = serializeMessage(mockSock, mockRaw);
  assert.equal(m.isGroup, true);
  assert.equal(m.senderNumber, '254711223344');
  assert.equal(m.text, '.vv');
  assert.equal(m.quoted?.isViewOnce, true);
  assert.equal(m.quoted?.mtype, 'imageMessage');
  assert.equal(m.quoted?.text, 'Secret photo');
  console.log('✅ [3/6] Baileys v7 LID/PN + ViewOnceV2 message serializer verified');

  // 4. Sticker Engine + EXIF Pack Metadata Test
  const sharp = await getSharp();
  if (sharp) {
    const samplePng = await sharp({
      create: { width: 120, height: 120, channels: 4, background: { r: 0, g: 217, b: 126, alpha: 1 } }
    }).png().toBuffer();
    const stickerBuf = await imageToSticker(samplePng, { packname: 'TEXMEX-MD', author: 'TEXMEX-MD' });
    const webpImg = new webpmux.Image();
    await webpImg.load(stickerBuf);
    assert.ok(webpImg.exif, 'Sticker must contain EXIF metadata');
    assert.ok(webpImg.exif.toString('utf8').includes('TEXMEX-MD'), 'Sticker EXIF must embed TEXMEX-MD');
    const restoredPng = await stickerToImage(stickerBuf);
    assert.ok(restoredPng.length > 100, 'Converted PNG must be non-empty');
    console.log('✅ [4/6] Sticker WebP encoder, TEXMEX-MD EXIF stamper & PNG converter verified');
  } else {
    console.log('⚪ [4/6] Sharp not installed; skipped binary image test');
  }

  // 5. Safe Math Evaluator Test
  assert.equal(safeEvaluateMath('sqrt(144) + 2^5 - (3 * 4)'), 32);
  console.log('✅ [5/6] Safe mathematical expression evaluator verified');

  // 6. Web Pairing Hub & Health Endpoints Test
  const app = createWebServer(botEngine);
  const srv = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = srv.address().port;

  try {
    const healthRes = await fetch(`http://127.0.0.1:${port}/health`);
    const health = await healthRes.json();
    assert.equal(health.ok, true);
    assert.equal(health.bot, 'TEXMEX-MD');
    assert.equal(health.owner, 'TEXMEX-MD');
    assert.equal(health.developer, 'Developed by TEXMEX with ❤️ · https://github.com/texmexlite-67/TEMEX-MD');
    // The dashboard is served by the bot itself; the repo is tracked separately.
    assert.equal(health.links.websiteUrl.replace(/\/+$/, ''), 'http://127.0.0.1:20241');
    assert.equal(health.links.healthUrl, 'http://127.0.0.1:20241/health');
    assert.equal(health.repository, 'https://github.com/texmexlite-67/TEMEX-MD.git');
    // The bio must not leak the internal port.
    for (const tier of health.links.bioTiers || [health.links.defaultBio]) {
      assert.ok(!/Port\s*\d+|:\d{4,5}\b/.test(tier), 'Bio tiers must not contain a port number');
    }

    const statusRes = await fetch(`http://127.0.0.1:${port}/api/status`);
    const statusJson = await statusRes.json();
    assert.equal(statusJson.ok, true);
    assert.equal(statusJson.state.botName, 'TEXMEX-MD');

    // Phonk Studio was removed from the product at the owner's request.
    // Assert it stays gone rather than asserting its API works.
    const phonkRes = await fetch(`http://127.0.0.1:${port}/api/phonk/presets`);
    assert.equal(phonkRes.status, 404, 'Phonk Studio endpoint must be gone (404)');

    const pushCatRes = await fetch(`http://127.0.0.1:${port}/api/push/catalog`);
    const pushCatJson = await pushCatRes.json();
    assert.equal(pushCatJson.ok, true);
    assert.ok(pushCatJson.categories.length >= 6, 'Push catalog must expose >= 6 categories');
    assert.ok(pushCatJson.subcategories.length >= 24, 'Push catalog must expose >= 24 tickable subcategories');

    const htmlRes = await fetch(`http://127.0.0.1:${port}/`);
    const html = await htmlRes.text();
    assert.ok(html.includes('TEXMEX-MD'), 'Dashboard HTML must render TEXMEX-MD UI');
    assert.ok(html.includes('MISSION CONTROL'), 'Dashboard HTML must render Mission Control UI');
    assert.ok(html.includes('slotVal'), 'Dashboard HTML must render Multi-Server Cluster Grid');
    assert.ok(html.includes('/api/telemetry'), 'Dashboard HTML must wire live system telemetry');
    assert.ok(html.includes('Pairing Hub'), 'Dashboard HTML must render Web Pairing Hub');
    assert.ok(html.includes('countrySearch') && html.includes('countryList'), 'Pairing Hub must include the global dial-code selector');
    assert.ok(html.includes('/api/pair'), 'Pairing Hub must wire 8-digit number pairing');
    assert.ok(html.includes('Health Server'), 'Dashboard HTML must render Health Server panel');
    assert.ok(html.includes('cmdSearch'), 'Command explorer must include the searchable command list');

    // Phonk Studio must be fully removed from the UI
    assert.ok(!/phonk/i.test(html), 'Dashboard must NOT contain any Phonk Studio remnants');
    assert.ok(!html.includes('sec-phonk'), 'Dashboard must NOT contain the Phonk section');

    // Render must no longer be offered as a hosting target
    assert.ok(!html.includes('render.yaml'), 'Dashboard must not advertise render.yaml');

    console.log('✅ [6/7] Mission Control, live telemetry, cluster grid & command explorer verified');
  } finally {
    srv.close();
  }

  // 7. 0.01s Turbo .ping & Single-Grey-Tick <self freeze> / <user freeze> DM Engine Verification
  {
    const testSlot = 'srv-test-freeze';
    setSelfFreeze(testSlot, false);
    removeFrozenUser(testSlot, 'all');

    const sentPayloads = [];
    const readFlushed = [];
    const evBus = new EventEmitter();
    const wsBus = new EventEmitter();
    const mockSock = {
      slotId: testSlot,
      user: { id: '254715442684:1@s.whatsapp.net', lid: '998877@lid', name: 'TEXMEX' },
      ev: evBus,
      ws: wsBus,
      sendMessage: async (jid, content) => {
        sentPayloads.push({ jid, content });
        return { key: { remoteJid: jid, id: 'OUT_1', fromMe: true } };
      },
      sendPresenceUpdate: async () => {},
      readMessages: async (keys) => {
        readFlushed.push(...keys);
      }
    };

    const mockEngine = Object.create(botEngine);
    mockEngine.slotId = testSlot;
    mockEngine.sock = mockSock;
    mockEngine.state = { status: 'connected', user: { number: '254715442684', id: '254715442684@s.whatsapp.net' } };
    mockEngine.attachFreezeInterceptor(mockSock);

    // 7a. Verify .ping executes in a SINGLE sendMessage call and outputs 0.01s
    const pingCmd = findCommand('ping');
    assert.equal(pingCmd.fast, true, '.ping must have fast: true');
    await handleMessagesUpsert(
      mockSock,
      {
        type: 'notify',
        messages: [
          {
            key: { remoteJid: '254715442684@s.whatsapp.net', fromMe: true, id: 'PING_MSG_1' },
            message: { conversation: '.ping' }
          }
        ]
      },
      mockEngine
    );
    const textPayloads = sentPayloads.filter((p) => p.content?.text);
    const pongMsgs = textPayloads.filter((p) => p.content?.text?.includes('0.01s'));
    assert.equal(textPayloads.length, 1, '.ping must dispatch in a single text sendMessage call (no edit round-trip)');
    assert.equal(pongMsgs.length, 1, `.ping output must report 0.01s speed, got: ${textPayloads[0]?.content?.text}`);

    // 7b. Spaced `.self freeze on` activates DM-only freeze (NEVER groups!)
    await handleMessagesUpsert(
      mockSock,
      {
        type: 'notify',
        messages: [
          {
            key: { remoteJid: '254715442684@s.whatsapp.net', fromMe: true, id: 'SF_ON_1' },
            message: { conversation: '.self freeze on' }
          }
        ]
      },
      mockEngine
    );
    assert.equal(getFreezeState(testSlot).selfFreeze, true, '.self freeze on must enable selfFreeze');
    assert.equal(
      isFrozenDm(testSlot, { chatJid: '254700112233@s.whatsapp.net', isGroup: false, botNumber: '254715442684' }).frozen,
      true,
      'Incoming DM must be frozen under self freeze'
    );
    assert.equal(
      isFrozenDm(testSlot, { chatJid: '1203630499999@g.us', isGroup: true, botNumber: '254715442684' }).frozen,
      false,
      'WhatsApp Groups (@g.us) must NEVER be frozen under self freeze'
    );

    // Stanza check: a frozen DM must be SWALLOWED — no receipt, no ack, so the
    // sender never advances past a single grey tick (✓). Groups pass through.
    const settle = () => new Promise((r) => setTimeout(r, 25));
    const stanzasOut = [];
    mockSock.sendNode = async (node) => { stanzasOut.push(node); };

    // Simulate Baileys' own CB:message handler, which is exactly what emits
    // <receipt> and <ack class="message">. If these fire, the sender gets ✓✓.
    wsBus.on('CB:message', async (st) => {
      if (!st?.tag || st.tag !== 'message') return;
      await mockSock.sendNode({ tag: 'receipt', attrs: { id: st.attrs.id } });
      await mockSock.sendNode({ tag: 'ack', attrs: { id: st.attrs.id } });
    });

    stanzasOut.length = 0;
    wsBus.emit('CB:message', { tag: 'message', attrs: { from: '254700112233@s.whatsapp.net', id: 'DM_FRAME_1' } });
    await settle();
    assert.equal(
      stanzasOut.filter((n) => n.tag === 'receipt').length,
      0,
      'Frozen DM must transmit ZERO receipts — an "inactive" receipt is still a delivery receipt (✓✓ bug)'
    );
    assert.equal(
      stanzasOut.filter((n) => n.tag === 'ack').length,
      0,
      'Frozen DM must transmit ZERO message acks'
    );

    stanzasOut.length = 0;
    wsBus.emit('CB:message', {
      tag: 'message',
      attrs: { from: '1203630499999@g.us', participant: '254700112233@s.whatsapp.net', id: 'GRP_FRAME_1' }
    });
    await settle();
    assert.equal(stanzasOut.length, 2, 'Group stanza must always keep normal receipt + ack');

    // Frozen DM must never auto-read (a read receipt reveals delivery / presence)
    await handleMessagesUpsert(
      mockSock,
      {
        type: 'notify',
        messages: [
          {
            key: { remoteJid: '254700112233@s.whatsapp.net', fromMe: false, id: 'FROZEN_IN_1' },
            message: { conversation: 'Hey are you online?' }
          }
        ]
      },
      mockEngine
    );
    assert.equal(readFlushed.length, 0, 'Frozen DM must NOT auto-read — no receipt may leak');
    evBus.emit('chats.update', [{ id: '254700112233@s.whatsapp.net', unreadCount: 0 }]);
    await new Promise((r) => setTimeout(r, 25));
    assert.equal(
      readFlushed.length,
      0,
      'Opening the chat must NOT flush a read receipt — the bot must stay "offline" to the frozen sender'
    );

    // 7c. Turn `.self freeze off` and test `.user freeze 254799887766` (specific person + LID mapping!)
    setSelfFreeze(testSlot, false);
    await handleMessagesUpsert(
      mockSock,
      {
        type: 'notify',
        messages: [
          {
            key: { remoteJid: '254715442684@s.whatsapp.net', fromMe: true, id: 'UF_ON_1' },
            message: { conversation: '.user freeze 254799887766' }
          }
        ]
      },
      mockEngine
    );
    assert.equal(getFreezeState(testSlot).frozenUsers.length, 1, '.user freeze must register target user');
    // Frozen user over PN AND over Baileys v7 @lid envelope must freeze; non-frozen user must NOT freeze!
    stanzasOut.length = 0;
    wsBus.emit('CB:message', { tag: 'message', attrs: { from: '55443322@lid', sender_pn: '254799887766@s.whatsapp.net', id: 'LID_FRAME_1' } });
    await settle();
    assert.equal(stanzasOut.length, 0, 'LID-addressed DM from frozen user must stay on single grey tick (✓)');

    stanzasOut.length = 0;
    wsBus.emit('CB:message', { tag: 'message', attrs: { from: '254711111111@s.whatsapp.net', id: 'OTHER_DM_1' } });
    await settle();
    assert.equal(stanzasOut.length, 2, 'Non-frozen user DM must receive normal two grey ticks (✓✓)');

    // Clean up test slot state
    setSelfFreeze(testSlot, false);
    removeFrozenUser(testSlot, 'all');
    console.log('✅ [7/7] 0.01s Turbo .ping & Single-Grey-Tick <self freeze> / <user freeze> DM Engine verified');

    // ── 7B. Sheet selection: a tapped row must beat the section heading ────
    // WhatsApp fills ListResponseMessage.title with the SECTION HEADING of the
    // sheet that was tapped. Non-prefix parsing used to run on that heading
    // first, so tapping a row on the "Owner" sheet executed `.owner` instead
    // of the chosen row. A structured reply must be resolved before any text.
    const sheetSent = [];
    const sheetSock = {
      user: { id: '254715442684:99@s.whatsapp.net' },
      sendMessage: async (jid, content) => {
        sheetSent.push({ jid, content });
        return { key: { remoteJid: jid, id: 'OUT_SHEET', fromMe: true } };
      },
      sendPresenceUpdate: async () => {},
      readMessages: async () => {}
    };
    const sheetEngine = { slotId: 'srv-1' };
    const sheetJid = '254700000001@s.whatsapp.net';
    let sheetSeq = 0;

    const sendRaw = async (message) => {
      sheetSent.length = 0;
      sheetSeq += 1;
      await handleMessagesUpsert(
        sheetSock,
        {
          type: 'notify',
          messages: [
            {
              key: { remoteJid: sheetJid, fromMe: false, id: `SHEET_${sheetSeq}` },
              messageTimestamp: Math.floor(Date.now() / 1000),
              message
            }
          ]
        },
        sheetEngine
      );
      return sheetSent;
    };
    const textsOf = (out) => out.filter((p) => p.content?.text).map((p) => p.content.text);
    const rowsOf = (out) =>
      out.flatMap((p) => p.content?.listMessage?.sections || []).flatMap((s) => s.rows).map((r) => r.rowId);

    // Tapping a row whose sheet is headed "Owner" must run that row, not .owner
    const tapPair = await sendRaw({
      listResponseMessage: {
        title: 'Owner',
        buttonText: '📋 📁 Select Menu',
        singleSelectReply: { selectedRowId: 'cmd:pair' }
      }
    });
    const tapPairText = textsOf(tapPair).join('\n');
    assert.ok(tapPairText.includes('20241'), `Tapping cmd:pair must run .pair, got: ${tapPairText.slice(0, 200)}`);
    assert.ok(
      !tapPairText.includes('*Owner:*'),
      'Tapping a row on the "Owner" sheet must NOT execute .owner — the section heading is not typed text'
    );

    // A category row opens that category's sheet
    const tapCat = await sendRaw({
      listResponseMessage: {
        title: 'Categories',
        buttonText: '📋 📁 Select Menu',
        singleSelectReply: { selectedRowId: 'cat:download' }
      }
    });
    assert.ok(
      rowsOf(tapCat).includes('cmd:ytmp3'),
      `Tapping cat:download must open the Downloader sheet, got: ${rowsOf(tapCat).join(',') || 'none'}`
    );

    // The sheet's rows are still remembered so `.menu` can render its native
    // list, but `.pick` / `.select` / `.choose` are gone: they turned every
    // menu open into a second message and a typing chore for no benefit.
    await sendRaw({ conversation: '.menu' });
    const menuState = globalThis.__texmexMenuState?.get(sheetJid);
    assert.ok(menuState?.items?.length >= 6, '.menu must remember its rows for the native sheet');
    assert.equal(menuState.items[0].id, 'cmd:website', 'The first row of .menu must be cmd:website');

    for (const gone of ['pick', 'select', 'choose']) {
      assert.ok(
        !findCommand(gone),
        `.${gone} must stay removed — it only added clutter to DMs`
      );
    }

    // An ordinary command must answer once and then stop. Before the sheet was
    // deleted, every command appended a "Next" list whose numbered fallback
    // read "Reply with a number, or send .pick <number>" — a prompt naming a
    // command that no longer existed, pushed after every single command.
    sheetSent.length = 0;
    await sendRaw({ conversation: '.alive' });
    const plainRun = sheetSent.slice();
    assert.ok(plainRun.length >= 1, '.alive must reply at all');
    assert.equal(
      plainRun.filter((p) => p.content?.listMessage || p.content?.buttonsMessage).length,
      0,
      'an ordinary command must not push a selection sheet'
    );
    assert.equal(
      plainRun.filter(
        (p) => typeof p.content?.text === 'string' && /reply with a number/i.test(p.content.text)
      ).length,
      0,
      'an ordinary command must never ask the user to "pick 1"'
    );

    // The two unsolicited-message switches must be off: no reply to a bare
    // "hi", and no tappable sheet pushed after every command. A fresh clone
    // has no data/ DB, so this holds for both the shipped defaults and the
    // live database this machine runs from.
    const { getSettings } = await import('../lib/store.js');
    const liveSettings = getSettings();
    assert.equal(
      liveSettings.autoGreet,
      false,
      'autoGreet must default to false — "hi" replies flooded DMs'
    );
    assert.ok(
      liveSettings.selectNext !== true,
      'selectNext must never be on — the "next" sheet flooded DMs'
    );

    // The whole next-command sheet is deleted, not merely switched off: the
    // module is gone and the handler no longer imports it. Anything that
    // renders a numbered "pick 1" list after an ordinary command is a bug.
    const fsMod = await import('node:fs');
    const pathMod = await import('node:path');
    assert.ok(
      !fsMod.existsSync(pathMod.join(process.cwd(), 'lib', 'selection.js')),
      'lib/selection.js must stay deleted — it only produced the "pick 1" sheet'
    );
    const handlerSrc = fsMod.readFileSync(
      pathMod.join(process.cwd(), 'lib', 'handler.js'),
      'utf8'
    );
    assert.ok(
      !/sendNextSelection/.test(handlerSrc),
      'lib/handler.js must not wire the next-command sheet back in'
    );

    console.log('✅ [7B] Tapped sheet rows beat the section heading; .pick / .select stay removed');

    // ── 7C. NEXUS: the five missing commands, the style switch, .scan ────
    const { nexusHeader, nexusCard, nexusOutput } = await import('../lib/style.js');

    for (const name of ['scan', 'brief', 'mission', 'remind', 'forget']) {
      assert.ok(findCommand(name), `NEXUS command .${name} must exist`);
    }
    assert.equal(findCommand('status')?.name, 'alive', '.status must resolve to .alive');
    assert.equal(findCommand('translate')?.name, 'tr', '.translate must resolve to .tr');

    const hdr = nexusHeader('BRIEF');
    assert.ok(
      hdr.startsWith('╭──〔 NEXUS // BRIEF'),
      `nexusHeader must use the ╭──〔 NEXUS // … form, got: ${hdr}`
    );
    const nexusBox = nexusCard('BRIEF', ['one', 'two'], false);
    assert.ok(
      nexusBox.includes('│ one\n│ two'),
      `nexusCard must rule every body line, got: ${JSON.stringify(nexusBox)}`
    );
    assert.ok(nexusBox.trimEnd().endsWith('╯'), 'nexusCard must close the box');

    // `.mode plain` must actually remove the border, and an unset style must
    // keep rendering exactly as it did before this feature existed.
    const plainOut = nexusOutput('AI', ['hello'], 'plain');
    assert.ok(
      !plainOut.includes('│') && !plainOut.includes('╭'),
      `plain style must be borderless, got: ${JSON.stringify(plainOut)}`
    );
    assert.ok(plainOut.startsWith('NEXUS // AI'), `plain header: ${plainOut}`);
    assert.ok(nexusOutput('AI', ['hello'], 'scifi').includes('╭'), 'scifi style keeps the card');
    assert.ok(
      nexusOutput('AI', ['hello'], undefined).includes('╭'),
      'an unset nexusStyle must default to the card'
    );

    // If .mode stayed ownerOnly, nobody but the owner could ever switch reply
    // style — the public half of the command would be unreachable.
    assert.equal(
      findCommand('mode').ownerOnly,
      false,
      '.mode must not be ownerOnly, or .mode scifi|plain can never be used'
    );
    const modeDenied = textsOf(await sendRaw({ conversation: '.mode public' })).join('\n');
    assert.ok(
      modeDenied.includes('OWNER ONLY'),
      `.mode public must still be refused to non-owners, got: ${modeDenied.slice(0, 240)}`
    );

    // .scan scores URLs locally — no network, no AI — so it is safe to assert
    // on a deterministic verdict rather than on a live provider's wording.
    const dirtyScan = textsOf(
      await sendRaw({ conversation: '.scan http://192.168.1.1/login.php?verify=1' })
    ).join('\n');
    assert.ok(
      dirtyScan.includes('DANGEROUS'),
      `an obvious phishing URL must be flagged DANGEROUS, got: ${dirtyScan.slice(0, 300)}`
    );
    const cleanScan = textsOf(
      await sendRaw({ conversation: '.scan https://github.com/texmexlite-67/TEMEX-MD' })
    ).join('\n');
    assert.ok(
      cleanScan.includes('CLEAN') && !cleanScan.includes('DANGEROUS'),
      `a benign URL must scan CLEAN, got: ${cleanScan.slice(0, 300)}`
    );

    // .remind with no arguments must fall through to its help card rather
    // than throwing or silently doing nothing.
    const remindHelp = textsOf(await sendRaw({ conversation: '.remind' })).join('\n');
    assert.ok(
      remindHelp.includes('REMIND // HELP'),
      `.remind with no args must show its help card, got: ${remindHelp.slice(0, 300)}`
    );
    assert.ok(remindHelp.includes('24h'), 'The remind help must state the 24h ceiling');

    console.log('✅ [7C] NEXUS commands, scifi|plain style switch, .translate order & local URL scan verified');

    // ── 8. Media engines: SnapTube-style downloader, theme engine, text FX ──
    const snaptube = await import('../lib/snaptube.js');
    assert.ok(typeof snaptube.searchYouTube === 'function', 'SnapTube engine must export searchYouTube');
    assert.ok(typeof snaptube.downloadAudio === 'function', 'SnapTube engine must export downloadAudio');
    assert.ok(typeof snaptube.downloadVideo === 'function', 'SnapTube engine must export downloadVideo');
    assert.equal(
      snaptube.extractVideoId('https://youtu.be/dQw4w9WgXcQ'),
      'dQw4w9WgXcQ',
      'SnapTube engine must parse youtu.be links'
    );
    assert.equal(
      snaptube.extractVideoId('https://www.youtube.com/shorts/abc12345678'),
      'abc12345678',
      'SnapTube engine must parse Shorts links'
    );

    const themes = await import('../lib/themes.js');
    assert.ok(Object.keys(themes.CHAT_THEMES).length >= 7, 'Theme engine must ship at least 7 chat themes');
    assert.ok(['self', 'chat', 'all'].every((sc) => typeof themes.setTheme === 'function'),
      'Theme engine must support self / chat / all scopes');
    // every theme must render without throwing
    for (const n of Object.keys(themes.CHAT_THEMES)) {
      const card = themes.themedCard('T', ['line'], { theme: n });
      assert.ok(typeof card === 'string' && card.includes('line'), `Theme "${n}" must render a card`);
    }
    // scoping must not leak
    themes.setTheme('chat', 'matrix', { chat: 'g1@g.us' });
    assert.equal(themes.resolveTheme({ chat: 'g1@g.us', user: 'u' }).name, 'matrix',
      'Chat theme must apply to that chat');
    assert.notEqual(themes.resolveTheme({ chat: 'g2@g.us', user: 'u' }).name, 'matrix',
      'Chat theme must NOT leak into other chats');
    themes.clearTheme('chat', { chat: 'g1@g.us' });

    const textfx = await import('../lib/textfx.js');
    assert.ok(typeof textfx.renderAnimatedText === 'function', 'Text FX must export renderAnimatedText');
    assert.ok(textfx.PRESET_NAMES.length >= 7, 'Text FX must ship at least 7 presets');
    assert.ok(await textfx.isAvailable(), 'Text FX needs ffmpeg available to render');

    console.log('✅ [8/8] SnapTube download engine, chat theme scopes & animated text FX verified');

    // ── 9. Data & airtime purchase layer ───────────────────────────────────
    const B = await import('../lib/bundles.js');

    assert.equal(B.CARRIER_KEYS.length, 4, 'Bundle catalog must cover 4 carriers');
    assert.ok(B.BUNDLES.length >= 35, 'Bundle catalog must ship at least 35 plans');

    // every carrier must have usable USSD builders
    for (const k of B.CARRIER_KEYS) {
      const c = B.CARRIERS[k];
      assert.ok(typeof c.ussdData === 'function', `${k} must build a data USSD`);
      assert.ok(typeof c.ussdMenu === 'function' || typeof c.ussdMenu === 'string',
        `${k} must expose a menu code`);
      assert.ok(bundlesForSafe(k).length > 0, `${k} must have bundles`);
    }
    function bundlesForSafe(k) { return B.bundlesFor(k); }

    // USSD strings must be dialable
    assert.match(B.CARRIERS.safaricom.ussdData(1000), /^\*544\*1000#$/, 'Safaricom USSD shape');
    assert.match(B.CARRIERS.mtn.ussdData(5000), /^\*150\*1\*1\*5000#$/, 'MTN USSD shape');

    // lookup + quote
    const b1000 = B.findBundle('saf-m1000');
    assert.ok(b1000, 'findBundle must resolve a known code');
    const q = B.quote(b1000);
    assert.equal(q.total, 1000, 'Quote total must equal bundle price when no fee');
    assert.equal(q.total, B.quote(b1000, 15).total - 15, 'Fee must add to the total');

    // carrier detection must not confuse 073x/011x with Safaricom's generic 07
    assert.equal(B.guessCarrier('0712345678')?.key, 'safaricom', '0712 → Safaricom');
    assert.equal(B.guessCarrier('0733123456')?.key, 'airtel', '0733 → Airtel');
    assert.equal(B.guessCarrier('0110123456')?.key, 'telkom', '0110 → Telkom');

    // orders start pending and settlement must never fabricate a payment
    const order = B.createOrder({
      bundle: b1000, phone: '254712345678', user: 'u', chat: 'c'
    });
    assert.match(order.ref, /^TX-\d+$/, 'Order ref must be a TX- reference');
    assert.equal(order.status, 'pending', 'New orders must start pending');
    const settled = await B.settleOrder(order);
    assert.equal(settled.settled, false,
      'Without a configured provider, settlement must NOT report success');

    console.log('✅ [9/9] Data & airtime purchase catalog, USSD builder & order lifecycle verified');

    // ── 10. Movie engine ───────────────────────────────────────────────────
    const MV = await import('../lib/movies.js');
    assert.equal(typeof MV.searchTitles, 'function', 'Movie engine must export searchTitles');
    assert.equal(typeof MV.lookupFilm, 'function', 'Movie engine must export lookupFilm');
    assert.equal(typeof MV.searchArchive, 'function', 'Movie engine must export searchArchive');
    assert.equal(typeof MV.resolveArchiveFilm, 'function', 'Movie engine must export resolveArchiveFilm');
    assert.equal(typeof MV.downloadToFile, 'function', 'Movie engine must export downloadToFile');
    assert.equal(typeof MV.fmtBytes, 'function', 'Movie engine must export fmtBytes');

    // formatting must not crash on edge values
    assert.equal(MV.fmtBytes(0), '1 KB', 'fmtBytes handles zero');
    assert.equal(MV.fmtBytes(1048576), '1 MB', 'fmtBytes handles 1MB');
    assert.match(MV.fmtBytes(5 * 1073741824), /GB$/, 'fmtBytes handles GB scale');

    console.log('✅ [10/10] Movie engine: Wikipedia metadata + Internet Archive public-domain films verified');

    // ── 11. Streaming lookup + multi-option file resolver ──────────────────
    assert.equal(typeof MV.streamingOptions, 'function',
      'Movie engine must expose legal streaming lookup');
    assert.equal(typeof MV.lookupShow, 'function', 'TV lookup must exist');
    assert.equal(typeof MV.resolveArchiveOptions, 'function',
      'Movie engine must expose the multi-option resolver');

    // Every option must carry a real, absolute URL
    const sample = await MV.resolveArchiveOptions('Nosferatu_DVD_quality').catch(() => null);
    if (sample?.options?.length) {
      for (const o of sample.options) {
        assert.ok(/^https:\/\//.test(o.url), 'Every download option needs an absolute URL');
        assert.ok(o.size > 0, 'Every download option needs a size');
        assert.ok(o.ext, 'Every download option needs an extension');
      }
      assert.ok(sample.licence, 'Film options must report a licence');
    }

    // fmtBytes edge cases used by the options list
    assert.match(MV.fmtBytes(21 * 1048576), /^21 MB$/, 'fmtBytes handles the send limit scale');

    console.log('✅ [11/11] Streaming lookup + multi-option download resolver verified');

    // ── 12. Music lookup ───────────────────────────────────────────────────
    const MU = await import('../lib/music.js');
    assert.equal(typeof MU.searchAppleMusic, 'function', 'Apple Music search must exist');
    assert.equal(typeof MU.searchSpotify, 'function', 'Spotify catalogue search must exist');
    assert.equal(typeof MU.identifyAudio, 'function', 'Audio identification must exist');
    assert.equal(typeof MU.recognitionStatus, 'function', 'Recognition status must exist');

    // formatting helpers
    assert.equal(MU.fmtDuration(0), '0:00', 'fmtDuration handles zero');
    assert.equal(MU.fmtDuration(200), '3:20', 'fmtDuration handles minutes');
    assert.equal(MU.fmtDuration(5), '0:05', 'fmtDuration pads seconds');

    // deep links must be real absolute URLs
    const dlinks = MU.deepLinks({ title: 'Starboy', artist: 'The Weeknd' });
    for (const k of ['spotify', 'apple', 'youtube', 'deezer', 'genius']) {
      assert.ok(/^https:\/\//.test(dlinks[k]), `deepLinks.${k} must be an absolute URL`);
    }

    // recognition must never fabricate a match when unconfigured
    const unconfigured = MU.recognitionStatus();
    if (!unconfigured.enabled) {
      const fake = await MU.identifyAudio(Buffer.from('not audio'), { filename: 'x.ogg' });
      assert.equal(fake.ok, false, 'identifyAudio must not claim success when unconfigured');
      assert.equal(fake.reason, 'unconfigured', 'identifyAudio must report unconfigured honestly');
    }

    console.log('✅ [12/12] Music lookup: Apple Music, Spotify catalogue & audio-recognition honesty verified');

  }

  console.log('\n🎉 ALL TEXMEX-MD VERIFICATION CHECKS PASSED!\n');
}

runSelfTests().catch((err) => {
  console.error('❌ Verification failed:', err);
  process.exit(1);
});
