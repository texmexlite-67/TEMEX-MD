import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import axios from 'axios';
import config from '../config.js';
import { logger } from './logger.js';
import { getPluginSummary } from './plugins.js';
import { exportSessionId } from './session.js';
import {
  getSettings,
  updateSettings,
  getSlotConfig,
  updateSlotConfig,
  getStats,
  getFreezeState,
  setSelfFreeze,
  addFrozenUser,
  removeFrozenUser,
  getChannels,
  addChannel,
  removeChannel,
  getReactions,
  reactToChannel
} from './store.js';
import { hasFfmpeg, getSharp } from './env.js';
import {
  SCI_FI_ENDPOINT_TITLE,
  DEV_SIGNATURE,
  DEV_SIGNATURE_PLAIN,
  OFFICIAL_WEB_URL
} from './style.js';
import { askTexmexAiDetailed } from './ai.js';
import {
  pushContentToStatus,
  generateBrandedQrPoster,
  generateMotivationContent,
  generateQuoteContent,
  generatePsychologyContent,
  generateBibleContent,
  generateSpiritualContent,
  generatePrayerContent
} from './status-poster.js';
import {
  PUSH_CATEGORIES,
  PUSH_SUBCATEGORIES,
  findSubcategory,
  buildSubcategoryContent,
  dispatchSubcategoryItem
} from './push-catalog.js';
import { generateSpecializedPrayer } from './prayer-engine.js';
import { generateSpeechAudio } from './tts.js';
import { getPublicTunnelUrl, startPublicTunnel } from './tunnel.js';

function checkDashboardAuth(req, res, next) {
  if (!config.dashboardKey) return next();
  const provided =
    req.headers['x-dashboard-key'] ||
    req.query?.key ||
    req.body?.dashboardKey ||
    '';
  if (provided === config.dashboardKey) return next();
  return res.status(401).json({
    ok: false,
    error: 'Dashboard key required. Enter DASHBOARD_KEY in the top-right unlock field.'
  });
}

function resolveTargetEngine(botEngine, requestedSlotId) {
  const cluster = botEngine?.cluster;
  if (!cluster || !requestedSlotId) return botEngine;
  return cluster.getSlot(requestedSlotId) || botEngine;
}

export function createWebServer(botEngine) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Universal permissive headers for cloud proxies & live previews
  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-dashboard-key');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  // Cloud Keep-Alive & Platform Health Checks
  app.get(['/health', '/healthz', '/ping'], (req, res) => {
    const st = botEngine.getPublicState();
    const clusterInfo = botEngine.cluster ? botEngine.cluster.getClusterOverview({ maskNumbers: true }) : null;
    res.status(200).json({
      ok: true,
      title: SCI_FI_ENDPOINT_TITLE,
      bot: config.botName,
      owner: config.ownerName,
      developer: DEV_SIGNATURE_PLAIN,
      signature: DEV_SIGNATURE,
      repository: config.repoUrl,
      links: config.links,
      version: config.version,
      whatsappStatus: st.status,
      cluster: clusterInfo
        ? {
            totalServers: clusterInfo.totalServers,
            connectedCount: clusterInfo.connectedCount,
            freeCount: clusterInfo.freeCount
          }
        : undefined,
      platform: config.platform.id,
      uptimeSeconds: st.uptimeSeconds,
      timestamp: new Date().toISOString()
    });
  });

  // Public Telemetry, Selected Slot State & Full Multi-Server Cluster Overview
  app.get('/api/status', async (req, res) => {
    const sharp = await getSharp();
    const target = resolveTargetEngine(botEngine, req.query?.slotId);
    const clusterOverview = botEngine.cluster
      ? botEngine.cluster.getClusterOverview({ maskNumbers: true })
      : {
          totalServers: 1,
          maxServers: 1,
          connectedCount: stIsConnected(target) ? 1 : 0,
          freeCount: stIsConnected(target) ? 0 : 1,
          servers: [target.getPublicState()]
        };

    res.json({
      ok: true,
      title: SCI_FI_ENDPOINT_TITLE,
      developer: DEV_SIGNATURE_PLAIN,
      signature: DEV_SIGNATURE,
      repository: config.repoUrl,
      links: config.links,
      publicTunnelUrl: getPublicTunnelUrl() || null,
      locked: Boolean(config.dashboardKey),
      state: target.getPublicState({ maskUser: false }),
      cluster: clusterOverview,
      stats: getStats(),
      settings: getSettings(),
      capabilities: {
        sharp: Boolean(sharp),
        ffmpeg: hasFfmpeg(),
        node: process.version
      }
    });
  });

  // =========================================================================
  // MULTI-SERVER BOT CLUSTER ENDPOINTS (OPEN SERVERS FOR CLIENTS & MEMBERS)
  // =========================================================================
  app.get('/api/servers', (req, res) => {
    if (!botEngine.cluster) {
      return res.json({
        ok: true,
        totalServers: 1,
        maxServers: 1,
        connectedCount: 0,
        freeCount: 1,
        servers: [botEngine.getPublicState()]
      });
    }
    res.json({
      ok: true,
      ...botEngine.cluster.getClusterOverview({ maskNumbers: true })
    });
  });

  app.post('/api/servers/grab', (req, res) => {
    try {
      if (!botEngine.cluster) {
        return res.json({ ok: true, slot: botEngine.getPublicState(), autoAssigned: false });
      }
      const picked = botEngine.cluster.findOrSpawnFreeSlot(req.body?.preferredSlotId || '');
      res.json({
        ok: true,
        slot: picked.engine.getPublicState(),
        autoAssigned: picked.autoAssigned,
        cluster: botEngine.cluster.getClusterOverview({ maskNumbers: true })
      });
    } catch (err) {
      res.status(400).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/servers/spawn', checkDashboardAuth, (req, res) => {
    try {
      if (!botEngine.cluster) {
        return res.status(400).json({ ok: false, error: 'Cluster mode unavailable.' });
      }
      const engine = botEngine.cluster.spawnNewSlot(req.body?.label || '');
      res.json({
        ok: true,
        slot: engine.getPublicState(),
        cluster: botEngine.cluster.getClusterOverview({ maskNumbers: true })
      });
    } catch (err) {
      res.status(400).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/servers/restart', checkDashboardAuth, async (req, res) => {
    try {
      const slotId = String(req.body?.slotId || '').trim();
      if (!slotId) {
        return res.status(400).json({ ok: false, error: 'slotId is required (e.g. "srv-2").' });
      }
      const target = botEngine.cluster
        ? botEngine.cluster.getSlot(slotId)
        : resolveTargetEngine(botEngine, slotId);
      if (!target) return res.status(404).json({ ok: false, error: `Unknown slot ${slotId}.` });
      // Soft restart keeps the saved WhatsApp credentials - nobody is logged out.
      const state = typeof target.softRestart === 'function'
        ? await target.softRestart('dashboard button')
        : target.getPublicState();
      res.json({
        ok: true,
        slotId: target.slotId || slotId,
        state,
        cluster: botEngine.cluster ? botEngine.cluster.getClusterOverview({ maskNumbers: true }) : undefined
      });
    } catch (err) {
      res.status(400).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/server/qr', checkDashboardAuth, async (req, res) => {
    try {
      const slotId = String(req.body?.slotId || 'auto').trim();
      let target = resolveTargetEngine(botEngine, slotId === 'auto' ? '' : slotId);
      let autoAssigned = false;

      if (botEngine.cluster && (slotId === 'auto' || target.state?.status === 'connected')) {
        const picked = botEngine.cluster.findOrSpawnFreeSlot(slotId);
        target = picked.engine;
        autoAssigned = true;
      }

      const st = typeof target.activateQrMode === 'function'
        ? await target.activateQrMode()
        : target.getPublicState();

      res.json({
        ok: true,
        autoAssigned,
        slotId: target.slotId || 'srv-1',
        state: st
      });
    } catch (err) {
      res.status(400).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/server/config', checkDashboardAuth, (req, res) => {
    try {
      const slotId = String(req.body?.slotId || 'srv-1').trim();
      const patch = {};
      if (req.body?.label !== undefined) {
        const cleanLbl = String(req.body.label).trim().slice(0, 36);
        if (cleanLbl) patch.label = cleanLbl;
      }
      if (req.body?.botName !== undefined) {
        const cleanName = String(req.body.botName).trim().slice(0, 40);
        if (cleanName) patch.botName = cleanName;
      }
      if (req.body?.prefix !== undefined) {
        const cleanPref = String(req.body.prefix).trim().slice(0, 3);
        if (cleanPref) patch.prefix = cleanPref;
      }
      if (req.body?.mode && ['public', 'private'].includes(req.body.mode)) {
        patch.mode = req.body.mode;
      }
      const updated = updateSlotConfig(slotId, patch);
      res.json({ ok: true, slotConfig: updated });
    } catch (err) {
      res.status(400).json({ ok: false, error: err.message });
    }
  });

  // ── DM Freeze Shield API (Self Freeze & User Freeze) ──
  app.get('/api/freeze', checkDashboardAuth, (req, res) => {
    const slotId = String(req.query?.slotId || 'srv-1').trim();
    res.json({ ok: true, freeze: getFreezeState(slotId) });
  });

  app.post('/api/freeze/self', checkDashboardAuth, async (req, res) => {
    try {
      const slotId = String(req.body?.slotId || 'srv-1').trim();
      const target = resolveTargetEngine(botEngine, slotId);
      const cur = getFreezeState(slotId);
      const enabled = typeof req.body?.enabled === 'boolean' ? req.body.enabled : !cur.selfFreeze;
      const freeze = setSelfFreeze(slotId, enabled);
      await target.syncFreezePresence?.();
      // Restoring delivery when freeze is lifted so senders get real ✓✓ again.
      if (!freeze.selfFreeze) await target.releaseFrozenChat?.('').catch(() => 0);
      res.json({ ok: true, freeze });
    } catch (err) {
      res.status(400).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/freeze/user', checkDashboardAuth, async (req, res) => {
    try {
      const slotId = String(req.body?.slotId || 'srv-1').trim();
      const target = resolveTargetEngine(botEngine, slotId);
      const rawPhone = String(req.body?.phone || req.body?.number || '').trim();
      const label = String(req.body?.label || '').trim();
      const added = addFrozenUser(slotId, { number: rawPhone, jid: rawPhone.includes('@') ? rawPhone : '', label });
      if (!added) {
        return res.status(400).json({ ok: false, error: 'Enter a valid WhatsApp phone number (with country code).' });
      }
      await target.syncFreezePresence?.();
      res.json({ ok: true, ...added, freeze: getFreezeState(slotId) });
    } catch (err) {
      res.status(400).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/freeze/unfreeze', checkDashboardAuth, async (req, res) => {
    try {
      const slotId = String(req.body?.slotId || 'srv-1').trim();
      const target = resolveTargetEngine(botEngine, slotId);
      const who = String(req.body?.target || req.body?.phone || 'all').trim();
      const removed = removeFrozenUser(slotId, who);
      await target.syncFreezePresence?.();
      await target.releaseFrozenChat?.(who && who.includes('@') ? who : '').catch(() => 0);
      res.json({ ok: true, ...removed, freeze: getFreezeState(slotId) });
    } catch (err) {
      res.status(400).json({ ok: false, error: err.message });
    }
  });

  // =========================================================================
  // BEGINNER TICKABLE SUB-CATEGORY PUSH WORKFLOW ENDPOINTS
  // =========================================================================
  app.get('/api/push/catalog', (req, res) => {
    const slotId = String(req.query?.slotId || 'srv-1').trim();
    res.json({
      ok: true,
      slotId,
      slotConfig: getSlotConfig(slotId),
      categories: PUSH_CATEGORIES,
      subcategories: PUSH_SUBCATEGORIES
    });
  });

  // ── PUBLIC: motivational + Bible inspiration for the pairing dashboard ──
  // Deliberately unauthenticated so the landing page can show a daily verse
  // without asking a first-time visitor for a dashboard key. Read-only, no
  // user data, no side effects.
  app.get('/api/inspire', async (req, res) => {
    try {
      const kind = String(req.query?.kind || 'all').toLowerCase();
      const out = { ok: true, at: new Date().toISOString() };

      if (kind === 'bible' || kind === 'all') {
        try {
          out.bible = await generateBibleContent('');
        } catch {
          out.bible = null;
        }
      }
      if (kind === 'motivation' || kind === 'all') {
        try {
          out.motivation = await generateMotivationContent('');
        } catch {
          out.motivation = null;
        }
      }
      if (kind === 'quote' || kind === 'all') {
        try {
          out.quote = await generateQuoteContent('');
        } catch {
          out.quote = null;
        }
      }
      if (kind === 'psychology' || kind === 'all') {
        try {
          out.psychology = await generatePsychologyContent('');
        } catch {
          out.psychology = null;
        }
      }
      res.set('Cache-Control', 'public, max-age=120');
      res.json(out);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/push/preview', checkDashboardAuth, async (req, res) => {
    try {
      const rawList = Array.isArray(req.body?.subcategories) ? req.body.subcategories : [];
      const customNote = String(req.body?.customNote || '').trim();
      const chosen = rawList.map(findSubcategory).filter(Boolean).slice(0, 6);
      if (chosen.length === 0) {
        return res.status(400).json({ ok: false, error: 'Tick at least 1 sub-category first.' });
      }

      const previews = [];
      for (const sub of chosen) {
        if (sub.kind === 'audio') {
          // Fast text preview for voice subcategories without waiting for audio encoding
          const baseId =
            sub.id === 'voice_prayer' ? 'morning_prayer' :
            sub.id === 'voice_bible' ? 'bible_promise' :
            sub.id === 'voice_psych' ? 'cognitive_bias' : 'morning_discipline';
          const built = await buildSubcategoryContent(baseId, { customNote });
          previews.push({
            id: sub.id,
            num: sub.num,
            title: sub.title,
            tag: sub.tag,
            kind: 'audio',
            preview: `🎙️ [Spoken Neural Voice Script]\n${built.previewText}`
          });
        } else if (sub.kind === 'image_qr') {
          previews.push({
            id: sub.id,
            num: sub.num,
            title: sub.title,
            tag: sub.tag,
            kind: 'image_qr',
            preview: `📲 [1080×1350 Sci-Fi QR Invite Poster] Links contacts directly to ${OFFICIAL_WEB_URL} so they can claim a free bot server!`
          });
        } else {
          const built = await buildSubcategoryContent(sub.id, { customNote });
          previews.push({
            id: sub.id,
            num: sub.num,
            title: sub.title,
            tag: sub.tag,
            kind: built.kind,
            preview: built.previewText
          });
        }
      }

      res.json({ ok: true, previews });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/push/execute', checkDashboardAuth, async (req, res) => {
    try {
      const slotId = String(req.body?.slotId || 'srv-1').trim();
      const target = resolveTargetEngine(botEngine, slotId);
      if (!target.sock || target.state?.status !== 'connected') {
        return res.status(400).json({
          ok: false,
          error: `Server ${slotId.toUpperCase()} is not connected to WhatsApp yet. Pair your number on ${slotId.toUpperCase()} first (or switch to your connected server slot)!`
        });
      }

      const rawList = Array.isArray(req.body?.subcategories) ? req.body.subcategories : [];
      const chosen = rawList.map(findSubcategory).filter(Boolean).slice(0, 8);
      if (chosen.length === 0) {
        return res.status(400).json({ ok: false, error: 'Tick at least one sub-category checkbox to push.' });
      }

      const toStatus = req.body?.toStatus !== false;
      const toSelf = Boolean(req.body?.toSelf);
      if (!toStatus && !toSelf) {
        return res.status(400).json({ ok: false, error: 'Tick at least one destination (WhatsApp Status or Self DM).' });
      }

      const voice = String(req.body?.voice || getSlotConfig(slotId).voice || 'andrew').trim();
      const customNote = String(req.body?.customNote || '').trim();

      // Persist ticked selection for beginner convenience
      updateSlotConfig(slotId, {
        tickedSubcategories: chosen.map((c) => c.id),
        toStatus,
        toSelf,
        voice
      });

      const results = [];
      for (const sub of chosen) {
        const built = await buildSubcategoryContent(sub.id, {
          customNote,
          voice,
          webUrl: config.links?.websiteUrl || OFFICIAL_WEB_URL
        });
        const pushed = await dispatchSubcategoryItem(target.sock, built, {
          toStatus,
          toSelf,
          selfJid: target.state?.user?.id || ''
        });
        results.push(pushed);
      }

      res.json({
        ok: true,
        slotId: target.slotId || slotId,
        pushedCount: results.length,
        results
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/push/schedule', checkDashboardAuth, (req, res) => {
    try {
      const slotId = String(req.body?.slotId || 'srv-1').trim();
      const target = resolveTargetEngine(botEngine, slotId);
      const rawList = Array.isArray(req.body?.subcategories) ? req.body.subcategories : [];
      const chosen = rawList.map(findSubcategory).filter(Boolean);
      const enabled = Boolean(req.body?.enabled);

      if (enabled && chosen.length === 0) {
        return res.status(400).json({ ok: false, error: 'Tick at least 1 sub-category before enabling Auto-Push.' });
      }

      const updated = updateSlotConfig(slotId, {
        ...(chosen.length > 0 ? { tickedSubcategories: chosen.map((c) => c.id) } : {}),
        autoPushEnabled: enabled,
        autoPushIntervalMins: Math.max(15, Number(req.body?.intervalMinutes) || 120),
        toStatus: req.body?.toStatus !== false,
        toSelf: Boolean(req.body?.toSelf),
        voice: String(req.body?.voice || 'andrew').trim()
      });

      target.syncTickAutoPushScheduler?.();
      res.json({ ok: true, slotConfig: updated });
    } catch (err) {
      res.status(400).json({ ok: false, error: err.message });
    }
  });

  // =========================================================================
  // PAIRING, VAULT, TUNNEL & DIAGNOSTICS ENDPOINTS
  // =========================================================================
  app.post('/api/tunnel/refresh', checkDashboardAuth, async (req, res) => {
    try {
      const url = await startPublicTunnel(botEngine, { force: true });
      if (!url) {
        return res.status(503).json({
          ok: false,
          error: 'Could not establish Cloudflare tunnel right now. Please try again in a few seconds.'
        });
      }
      res.json({ ok: true, publicTunnelUrl: url, links: config.links });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.get('/api/plugins', (req, res) => {
    res.json({
      ok: true,
      title: SCI_FI_ENDPOINT_TITLE,
      developer: DEV_SIGNATURE_PLAIN,
      repository: config.repoUrl,
      ...getPluginSummary()
    });
  });

  // rolling 60-sample telemetry ring, shared across requests
  const telemetryHistory = [];
  function pushTelemetrySample(sample) {
    telemetryHistory.push(sample);
    if (telemetryHistory.length > 60) telemetryHistory.shift();
  }

  // ── Live system telemetry for the Mission Control dashboard ──────────
  // Real numbers only: no simulated charts. CPU load is the 1-minute OS
  // load average normalised by core count (0..1); memory is process RSS.
  app.get('/api/telemetry', (req, res) => {
    const load = os.loadavg()[0];
    const cores = os.cpus().length || 1;
    const mem = process.memoryUsage();
    const totalMem = os.totalmem();
    const cluster = botEngine.cluster
      ? botEngine.cluster.getClusterOverview({ maskNumbers: true })
      : { totalServers: 1, connectedCount: 0, freeCount: 0 };

    const sample = {
      ts: Date.now(),
      cpu: Math.max(0, Math.min(1, load / cores)),
      load1: Number(load.toFixed(2)),
      cores,
      memUsedMb: Number((mem.rss / 1048576).toFixed(1)),
      memTotalMb: Number((totalMem / 1048576).toFixed(0)),
      memPct: Math.max(0, Math.min(1, mem.rss / totalMem)),
      heapUsedMb: Number((mem.heapUsed / 1048576).toFixed(1)),
      uptimeSeconds: Math.floor(process.uptime()),
      platform: `${os.type()} ${os.arch()}`,
      node: process.version,
      pid: process.pid
    };
    pushTelemetrySample(sample);
    res.json({ ok: true, sample, history: telemetryHistory.slice(-60) });
  });

  app.get('/api/logs', checkDashboardAuth, (req, res) => {
    res.json({
      ok: true,
      logs: logger.getRecentLogs(120)
    });
  });

  app.post('/api/logs/clear', checkDashboardAuth, (req, res) => {
    const cleared = logger.clearLogs();
    res.json({ ok: true, cleared });
  });

  // Smart Multi-Server 8-Digit Pairing Code Endpoint:
  // Automatically routes new clients to a FREE server slot if the selected slot (e.g. SRV-01 +254715442684) is already connected!
  app.post('/api/pair', checkDashboardAuth, async (req, res) => {
    try {
      const { phone, useCustom, slotId, autoAssignFree } = req.body || {};
      if (botEngine.cluster) {
        const result = await botEngine.cluster.requestPairingSmart({
          slotId: slotId || 'auto',
          phone,
          useCustom: Boolean(useCustom),
          autoAssignFree: autoAssignFree !== false
        });
        return res.json({
          ok: true,
          ...result,
          cluster: botEngine.cluster.getClusterOverview({ maskNumbers: true })
        });
      }
      const result = await botEngine.requestPairing(phone, Boolean(useCustom));
      res.json({ ok: true, slotId: 'srv-1', ...result });
    } catch (err) {
      res.status(400).json({ ok: false, error: err.message });
    }
  });

  app.get('/api/session', checkDashboardAuth, (req, res) => {
    const target = resolveTargetEngine(botEngine, req.query?.slotId);
    const sessionId = typeof target.exportSlotSession === 'function'
      ? target.exportSlotSession()
      : exportSessionId(config.sessionDir);

    if (!sessionId) {
      return res.status(404).json({
        ok: false,
        error: `No active session saved on ${(target.slotId || 'srv-1').toUpperCase()} yet. Pair via 8-Digit Code or QR first.`
      });
    }
    res.json({ ok: true, slotId: target.slotId || 'srv-1', sessionId });
  });

  app.post('/api/session/import', checkDashboardAuth, async (req, res) => {
    try {
      const { sessionId, slotId } = req.body || {};
      let target = resolveTargetEngine(botEngine, slotId);
      if (botEngine.cluster && target.state?.status === 'connected' && !req.body?.forceOverwrite) {
        target = botEngine.cluster.findOrSpawnFreeSlot().engine;
      }
      await target.importSession(sessionId);
      res.json({
        ok: true,
        slotId: target.slotId || 'srv-1',
        message: `Session imported onto ${(target.slotId || 'srv-1').toUpperCase()}! Connecting to WhatsApp...`
      });
    } catch (err) {
      res.status(400).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/session/reset', checkDashboardAuth, async (req, res) => {
    try {
      const target = resolveTargetEngine(botEngine, req.body?.slotId);
      await target.resetSession();
      res.json({
        ok: true,
        slotId: target.slotId || 'srv-1',
        message: `Cleared session on ${(target.slotId || 'srv-1').toUpperCase()}. Slot is now free for pairing.`
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/restart', checkDashboardAuth, async (req, res) => {
    try {
      const target = resolveTargetEngine(botEngine, req.body?.slotId);
      target.restart();
      res.json({ ok: true, message: `Restarting ${(target.slotId || 'srv-1').toUpperCase()} socket...` });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/botdp/apply', checkDashboardAuth, async (req, res) => {
    try {
      const target = resolveTargetEngine(botEngine, req.body?.slotId);
      await target.applyBotDp();
      res.json({ ok: true, message: `Anime AI Bot DP applied on ${(target.slotId || 'srv-1').toUpperCase()}!` });
    } catch (err) {
      res.status(400).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/bio/apply', checkDashboardAuth, async (req, res) => {
    try {
      const target = resolveTargetEngine(botEngine, req.body?.slotId);
      const customText = String(req.body?.bio || '').trim();
      const customName = String(req.body?.name || '').trim();
      if (customText && target.isPrimary) {
        updateSettings({ customBio: customText === 'default' ? '' : customText });
      }
      const nameApplied = await target
        .applyProfileName(customName === 'default' ? '' : customName)
        .catch(() => config.links.extendedName);
      const applied = await target.applyBotBio(customText === 'default' ? '' : customText);
      res.json({ ok: true, name: nameApplied, bio: applied });
    } catch (err) {
      res.status(400).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/ai', checkDashboardAuth, async (req, res) => {
    try {
      const prompt = String(req.body?.prompt || '').trim();
      if (!prompt) return res.status(400).json({ ok: false, error: 'Prompt is required.' });

      // Optional per-caller scoping. The web oracle keeps its historic default
      // so existing callers see no change, while a bot calling in (TRUE-MDX)
      // can give each of its own users a private memory bucket instead of
      // sharing one conversation with every browser tab.
      const userKey = String(req.body?.userKey || '').trim().slice(0, 64) || 'web-nexus-oracle';
      const systemPrompt = String(req.body?.systemPrompt || '').trim().slice(0, 4000);

      const result = await askTexmexAiDetailed(prompt, {
        userKey,
        systemPrompt,
        useMemory: true
      });

      // A dead provider chain is reported as ok:false so a caller bot can fall
      // through to its own next provider rather than treating "⚠️ All N AI
      // providers failed" as a real answer. The dashboard renders this the
      // same way it rendered the old ⚠️ reply.
      if (result.error) return res.status(502).json({ ok: false, error: result.error });

      res.json({ ok: true, reply: result.text, provider: result.provider || null });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/prayer', checkDashboardAuth, async (req, res) => {
    try {
      const type = String(req.body?.type || 'self').trim();
      const note = String(req.body?.note || '').trim();
      const prayer = await generateSpecializedPrayer(type, note);
      res.json({ ok: true, prayer });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/tts', checkDashboardAuth, async (req, res) => {
    try {
      const target = resolveTargetEngine(botEngine, req.body?.slotId);
      const category = String(req.body?.category || '').toLowerCase().trim();
      const topic = String(req.body?.topic || '').trim();
      const voice = String(req.body?.voice || getSettings().ttsVoice || 'andrew').trim();
      let script = String(req.body?.text || '').trim();

      if (!script && category) {
        if (category === 'bible') script = await generateBibleContent(topic);
        else if (category === 'prayer') script = await generatePrayerContent(topic);
        else if (category === 'motivate' || category === 'motivation') script = await generateMotivationContent(topic);
        else if (category === 'psych' || category === 'psychology') script = await generatePsychologyContent(topic);
        else if (category === 'quote') script = await generateQuoteContent(topic);
        else if (category === 'spiritual') script = await generateSpiritualContent(topic);
      }
      if (!script) {
        return res.status(400).json({ ok: false, error: 'Provide text or choose a category.' });
      }

      const ttsRes = await generateSpeechAudio(script, { voice, preferOpusPtt: Boolean(req.body?.pushToStatus) });

      let pushedInfo = null;
      if (req.body?.pushToStatus) {
        if (!target.sock || target.state?.status !== 'connected') {
          return res.status(400).json({ ok: false, error: `WhatsApp is not connected on ${(target.slotId || 'srv-1').toUpperCase()} yet.` });
        }
        const statusMime = ttsRes.mimetype === 'audio/mpeg' ? 'audio/mp4' : ttsRes.mimetype;
        pushedInfo = await pushContentToStatus(target.sock, {
          audio: ttsRes.buffer,
          mimetype: statusMime,
          ptt: true
        });
      }

      res.json({
        ok: true,
        script,
        spokenText: ttsRes.spokenText,
        voice: ttsRes.voice,
        voiceLabel: ttsRes.voiceLabel,
        engine: ttsRes.engine,
        audioDataUrl: `data:audio/mpeg;base64,${ttsRes.mp3Buffer.toString('base64')}`,
        pushedToStatus: Boolean(pushedInfo),
        recipientsCount: pushedInfo?.recipientsCount || 0
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/status/push', checkDashboardAuth, async (req, res) => {
    try {
      const target = resolveTargetEngine(botEngine, req.body?.slotId);
      if (!target.sock || target.state?.status !== 'connected') {
        return res.status(400).json({
          ok: false,
          error: `WhatsApp is not connected on ${(target.slotId || 'srv-1').toUpperCase()} yet.`
        });
      }
      const category = String(req.body?.category || '').toLowerCase().trim();
      const topic = String(req.body?.topic || '').trim();
      let statusText = String(req.body?.text || '').trim();

      if (category === 'qr' || category === 'webqr') {
        const targetUrl = topic || OFFICIAL_WEB_URL;
        const posterBuf = await generateBrandedQrPoster(targetUrl);
        const caption =
          statusText ||
          `⚡ *𝗧𝗘𝗫𝗠𝗘𝗫-𝗠𝗗 // 𝗡𝗘𝗫𝗨𝗦 𝗖𝗢𝗠𝗠* ⚡\n` +
            `📲 *Scan QR or open to grab a free Bot Server:*\n` +
            `🌐 ${targetUrl}\n\n` +
            `_${DEV_SIGNATURE}_`;

        const result = await pushContentToStatus(target.sock, {
          image: posterBuf,
          caption
        });

        return res.json({
          ok: true,
          type: 'qr_image',
          url: targetUrl,
          recipientsCount: result.recipientsCount,
          preview: caption
        });
      }

      if (!statusText && category) {
        if (category === 'bible') statusText = await generateBibleContent(topic);
        else if (category === 'prayer') statusText = await generatePrayerContent(topic);
        else if (category === 'motivate' || category === 'motivation') statusText = await generateMotivationContent(topic);
        else if (category === 'psych' || category === 'psychology') statusText = await generatePsychologyContent(topic);
        else if (category === 'quote') statusText = await generateQuoteContent(topic);
        else if (category === 'spiritual') statusText = await generateSpiritualContent(topic);
      }

      if (!statusText) {
        return res.status(400).json({ ok: false, error: 'Provide status text or select a category.' });
      }

      const result = await pushContentToStatus(target.sock, { text: statusText });
      res.json({
        ok: true,
        recipientsCount: result.recipientsCount,
        preview: statusText
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/settings', checkDashboardAuth, (req, res) => {
    const allowed = [
      'prefix',
      'multiPrefix',
      'mode',
      'cooldownSeconds',
      'chatbotMode',
      'autoVoice',
      'ttsVoice',
      'autoRead',
      'autoGreet',
      'autoStatusView',
      'autoStatusReact',
      'statusReactEmoji',
      'autoTyping',
      'antiDelete',
      'antiCall',
      'antiViewOnce',
      'menuImage',
      'autoSetBotDp'
    ];
    const patch = {};
    for (const key of allowed) {
      if (req.body && key in req.body) {
        patch[key] = req.body[key];
      }
    }
    const updated = updateSettings(patch);
    res.json({ ok: true, settings: updated });
  });

  // ── Nodewave invite link ──────────────────────────────────────────────
  // Public read (it renders on the page), owner-only write (it is a shared
  // broadcast surface, not something every visitor should be able to hijack).
  app.get('/api/invite', (req, res) => {
    const url = getSettings().nwInviteUrl || '';
    res.json({ ok: true, url });
  });

  app.post('/api/invite', checkDashboardAuth, (req, res) => {
    const raw = String(req.body?.url ?? '').trim();

    if (!raw) {
      const cleared = updateSettings({ nwInviteUrl: '' });
      return res.json({ ok: true, url: '', settings: { nwInviteUrl: cleared.nwInviteUrl } });
    }

    let u;
    try {
      u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    } catch {
      return res.status(400).json({ ok: false, error: 'That is not a valid URL.' });
    }

    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    const path = u.pathname.replace(/^\/+/, '').replace(/\/+$/, '');

    let normalised;
    if (host === 'whatsapp.com' || host === 'chat.whatsapp.com') {
      const chan = path.match(/^channel\/([A-Za-z0-9]{10,40})$/i);
      if (chan) normalised = `https://whatsapp.com/channel/${chan[1]}`;
    }
    if (!normalised && host === 'chat.whatsapp.com' && /^[A-Za-z0-9]{10,32}$/.test(path)) {
      normalised = `https://chat.whatsapp.com/${path}`;
    }
    // bare code
    if (!normalised && /^[A-Za-z0-9]{10,32}$/.test(raw)) {
      normalised = `https://chat.whatsapp.com/${raw}`;
    }

    if (!normalised) {
      return res.status(400).json({
        ok: false,
        error: 'Use a channel (whatsapp.com/channel/…) or a group invite (chat.whatsapp.com/…).'
      });
    }

    updateSettings({ nwInviteUrl: normalised });
    logger.info('INVITE', `Nodewave invite link set to ${normalised}`);
    return res.json({ ok: true, url: normalised });
  });

  // ── Nodewave channels ─────────────────────────────────────────────────
  // Read is public (the page renders them). Create/delete is creator-only:
  // enforced on the server via DASHBOARD_KEY, regardless of what the UI shows.
  app.get('/api/channels', (req, res) => {
    res.json({
      ok: true,
      channels: getChannels(),
      reactions: getReactions(),
      canCreate: Boolean(config.dashboardKey)
    });
  });

  app.post('/api/channels', checkDashboardAuth, (req, res) => {
    const raw = String(req.body?.url ?? '').trim();
    const name = String(req.body?.name ?? '').trim();

    if (!raw) return res.status(400).json({ ok: false, error: 'A channel link is required.' });

    let u;
    try {
      u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    } catch {
      return res.status(400).json({ ok: false, error: 'That is not a valid URL.' });
    }

    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    const path = u.pathname.replace(/^\/+/, '').replace(/\/+$/, '');
    const m = (host === 'whatsapp.com' || host === 'chat.whatsapp.com')
      ? path.match(/^channel\/([A-Za-z0-9]{10,40})$/i)
      : null;

    if (!m) {
      return res.status(400).json({
        ok: false,
        error: 'Use a WhatsApp channel link: whatsapp.com/channel/<id>.'
      });
    }

    const result = addChannel({
      name: name || 'Nodewave channel',
      url: `https://whatsapp.com/channel/${m[1]}`,
      createdBy: String(req.body?.createdBy || 'dashboard')
    });

    if (!result.ok) return res.status(409).json(result);
    logger.info('CHANNEL', `added ${result.channel.name} → ${result.channel.url}`);
    return res.json({ ok: true, channel: result.channel, channels: getChannels() });
  });

  app.delete('/api/channels/:id', checkDashboardAuth, (req, res) => {
    const result = removeChannel(String(req.params.id || ''));
    if (!result.ok) return res.status(404).json(result);
    return res.json({ ok: true, channels: getChannels() });
  });

  // ── Channel reactions ─────────────────────────────────────────────────
  // Deliberately unauthenticated: reacting is a visitor action. The store
  // validates the emoji against a fixed allowlist and the channel id must
  // exist, so this cannot be used to write arbitrary data.
  app.post('/api/channels/:id/react', (req, res) => {
    const result = reactToChannel(String(req.params.id || ''), String(req.body?.emoji || ''));
    if (!result.ok) return res.status(400).json(result);
    return res.json({ ok: true, tally: result.tally, reactions: getReactions() });
  });

  const publicDir = path.resolve(process.cwd(), 'public');
  app.use(express.static(publicDir));

  // SPA fallback — but never for API paths. A removed endpoint must 404
  // honestly instead of quietly returning the HTML page with a 200, which
  // makes a dead feature look alive.
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/studio')) {
      return res.status(404).json({ ok: false, error: 'Endpoint not found' });
    }
    res.sendFile(path.join(publicDir, 'index.html'));
  });

  return app;
}

function stIsConnected(eng) {
  return eng?.getPublicState?.()?.status === 'connected';
}

export function startKeepAliveLoop() {
  if (!config.keepAliveUrl) return null;
  const intervalMs = Math.max(60000, config.keepAliveIntervalMinutes * 60 * 1000);
  logger.info('KEEPALIVE', `Self-pinging ${config.keepAliveUrl} every ${config.keepAliveIntervalMinutes}m`);
  const timer = setInterval(() => {
    axios.get(config.keepAliveUrl, { timeout: 10000 }).catch(() => {});
  }, intervalMs);
  if (typeof timer.unref === 'function') timer.unref();
  return timer;
}
