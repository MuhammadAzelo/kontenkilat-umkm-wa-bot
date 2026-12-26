const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const multer = require('multer');
const { normalizePhone } = require('../utils/phone');
const {
  CATEGORY_TEMPLATES,
  SUBSCRIPTION_PACKAGES,
  ISLAMIC_ETHICS,
  resolveCategoryKey,
  getCategoryMeta,
} = require('../data/presets');

function createApiRouter({ db, config, aiService, botEngine, baileysClient, schedulerService }) {
  const router = express.Router();

  fs.mkdirSync(config.uploadsDir, { recursive: true });
  const upload = multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, config.uploadsDir),
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname || '.mp4') || '.mp4';
        cb(null, `sim_${Date.now()}_${Math.random().toString(36).slice(2, 7)}${ext}`);
      },
    }),
    limits: { fileSize: 40 * 1024 * 1024 },
  });

  router.get('/health', (_req, res) => {
    res.json({
      ok: true,
      edition: 'universal',
      waMode: config.waMode,
      aiConfigured: aiService.isConfigured(),
      geminiModel: config.geminiModel,
      wa: baileysClient ? baileysClient.getStatus() : { status: 'simulator', isReady: false },
    });
  });

  router.get('/meta', (_req, res) => {
    res.json({
      categories: Object.values(CATEGORY_TEMPLATES).map((c) => ({
        key: c.key,
        num: c.num,
        label: c.label,
      })),
      packages: SUBSCRIPTION_PACKAGES,
      ethics: ISLAMIC_ETHICS,
    });
  });

  router.get('/whatsapp/status', (_req, res) => {
    const waStatus = baileysClient
      ? baileysClient.getStatus()
      : { status: 'disconnected', isReady: false };

    const profiles = db
      .prepare('SELECT id, nomor_whatsapp, nama_kedai, kategori_usaha, jenis_usaha, aktif_paket_pagi, updated_at FROM umkm_profiles ORDER BY updated_at DESC')
      .all();

    const lastDeliveries = db
      .prepare('SELECT nomor_whatsapp, tanggal_wib, status, detail, created_at FROM riwayat_pengiriman ORDER BY id DESC LIMIT 10')
      .all();

    res.json({
      waMode: config.waMode,
      aiConfigured: aiService.isConfigured(),
      geminiModel: config.geminiModel,
      morningCron: config.morningCron,
      wa: waStatus,
      profiles,
      lastDeliveries,
    });
  });

  router.post('/whatsapp/connect', async (_req, res) => {
    if (!baileysClient) {
      return res.status(400).json({ ok: false, error: 'Mode Baileys tidak aktif.' });
    }
    const status = await baileysClient.connect();
    return res.json({ ok: true, wa: status });
  });

  router.post('/whatsapp/disconnect', async (_req, res) => {
    if (!baileysClient) {
      return res.status(400).json({ ok: false, error: 'Mode Baileys tidak aktif.' });
    }
    const status = await baileysClient.disconnect();
    return res.json({ ok: true, wa: status });
  });

  router.post('/whatsapp/logout', async (_req, res) => {
    if (!baileysClient) {
      return res.status(400).json({ ok: false, error: 'Mode Baileys tidak aktif.' });
    }
    const status = await baileysClient.logout();
    return res.json({ ok: true, wa: status });
  });

  router.post('/whatsapp/pairing-code', async (req, res) => {
    if (!baileysClient) {
      return res.status(400).json({ ok: false, error: 'Mode Baileys tidak aktif.' });
    }
    const result = await baileysClient.requestPairingCode(req.body?.phone);
    return res.status(result.ok ? 200 : 400).json(result);
  });

  router.post('/scheduler/morning', async (req, res) => {
    const force = Boolean(req.body?.force);
    const targetPhone = req.body?.phone ? normalizePhone(req.body.phone) : '';
    const summary = await schedulerService.runMorningBroadcast({ force, targetPhone });
    res.json({ ok: true, summary });
  });

  router.get('/simulator/messages', (req, res) => {
    const phone = normalizePhone(req.query.phone || '6281111111111');
    const messages = db
      .prepare('SELECT id, nomor_whatsapp, arah, isi_pesan, media_url, media_type, jenis, created_at FROM riwayat_pesan WHERE nomor_whatsapp = ? ORDER BY id ASC LIMIT 120')
      .all(phone);
    const profile = botEngine.getProfile(phone) || null;
    const session = botEngine.getActiveSession(phone) || null;
    const clips = session
      ? db.prepare('SELECT id, shot_id, original_name, size_bytes, is_sample FROM video_klip WHERE sesi_id = ? ORDER BY id ASC').all(session.id)
      : [];
    const latestResult = session
      ? db.prepare('SELECT * FROM video_hasil WHERE sesi_id = ? ORDER BY id DESC LIMIT 1').get(session.id) || null
      : null;

    res.json({ phone, profile, session, clips, latestResult, messages });
  });

  router.delete('/simulator/messages', (req, res) => {
    const phone = normalizePhone(req.query.phone || '6281111111111');
    db.prepare('DELETE FROM riwayat_pesan WHERE nomor_whatsapp = ?').run(phone);
    res.json({ ok: true });
  });

  router.post('/simulator/profile', async (req, res) => {
    const phone = normalizePhone(req.body?.phone || '6281111111111');
    const namaUsaha = String(req.body?.nama_kedai || '').trim();
    const catKey = resolveCategoryKey(req.body?.kategori_usaha) || 'kuliner';

    if (!namaUsaha) {
      return res.status(400).json({ ok: false, error: 'Nama usaha wajib diisi.' });
    }

    const profile = botEngine.upsertProfile(phone, {
      nama_kedai: namaUsaha,
      kategori_usaha: catKey,
    });
    const { session, aiSource } = await botEngine.createNewSession(phone, profile);
    return res.json({ ok: true, profile, session, aiSource });
  });

  router.post('/simulator/toggle-shot', (req, res) => {
    const phone = normalizePhone(req.body?.phone || '6281111111111');
    const shotId = Number(req.body?.shotId);
    const session = botEngine.getActiveSession(phone);
    if (!session || ![1, 2, 3, 4].includes(shotId)) {
      return res.status(400).json({ ok: false, error: 'Sesi atau nomor klip tidak valid.' });
    }
    const shots = JSON.parse(session.shots_json || '[]');
    const target = shots.find((s) => s.id === shotId);
    if (target) {
      target.done = !target.done;
      if (target.done && !target.takes) target.takes = 1;
      db.prepare('UPDATE konten_sesi SET shots_json = ? WHERE id = ?').run(JSON.stringify(shots), session.id);
    }
    return res.json({ ok: true, shots });
  });

  router.post('/simulator/options', (req, res) => {
    const phone = normalizePhone(req.body?.phone || '6281111111111');
    const session = botEngine.getActiveSession(phone);
    if (!session) {
      return res.status(400).json({ ok: false, error: 'Belum ada sesi aktif untuk nomor ini.' });
    }

    const optNoise = req.body?.opt_noise !== undefined ? (req.body.opt_noise ? 1 : 0) : session.opt_noise;
    const optAutocut = req.body?.opt_autocut !== undefined ? (req.body.opt_autocut ? 1 : 0) : session.opt_autocut;
    const optCaption = req.body?.opt_caption !== undefined ? (req.body.opt_caption ? 1 : 0) : session.opt_caption;
    const optBgm = req.body?.opt_bgm !== undefined ? (req.body.opt_bgm ? 1 : 0) : session.opt_bgm;
    const overlayText =
      typeof req.body?.overlay_text === 'string' && req.body.overlay_text.trim()
        ? req.body.overlay_text.trim().slice(0, 64)
        : session.overlay_text;

    db.prepare(`
      UPDATE konten_sesi
      SET opt_noise = ?, opt_autocut = ?, opt_caption = ?, opt_bgm = ?, overlay_text = ?
      WHERE id = ?
    `).run(optNoise, optAutocut, optCaption, optBgm, overlayText, session.id);

    const updated = db.prepare('SELECT * FROM konten_sesi WHERE id = ?').get(session.id);
    return res.json({ ok: true, session: updated });
  });

  router.post('/simulator/send', async (req, res) => {
    const phone = normalizePhone(req.body?.phone || '6281111111111');
    const text = String(req.body?.text || '').trim();
    if (!text) {
      return res.status(400).json({ ok: false, error: 'Pesan tidak boleh kosong.' });
    }

    db.prepare(`
      INSERT INTO riwayat_pesan (nomor_whatsapp, arah, isi_pesan, jenis)
      VALUES (?, 'masuk', ?, 'simulator')
    `).run(phone, text);

    const outcome = await botEngine.handleIncomingMessage({ from: phone, text });

    db.prepare(`
      INSERT INTO riwayat_pesan (nomor_whatsapp, arah, isi_pesan, media_url, media_type, jenis)
      VALUES (?, 'keluar', ?, ?, ?, 'simulator')
    `).run(
      phone,
      outcome.reply,
      outcome.mediaOut?.publicUrl || '',
      outcome.mediaOut?.mimeType || ''
    );

    return res.json({ ok: true, phone, outcome });
  });

  router.post('/simulator/upload-video', upload.single('video'), async (req, res) => {
    const phone = normalizePhone(req.body?.phone || '6281111111111');
    const caption = String(req.body?.caption || '').trim();
    if (!req.file) {
      return res.status(400).json({ ok: false, error: 'Pilih file video MP4/MOV/WebM terlebih dahulu.' });
    }

    const mediaUrl = `/media/uploads/${req.file.filename}`;
    db.prepare(`
      INSERT INTO riwayat_pesan (nomor_whatsapp, arah, isi_pesan, media_url, media_type, jenis)
      VALUES (?, 'masuk', ?, ?, ?, 'simulator')
    `).run(phone, caption || `[Video mentah: ${req.file.originalname}]`, mediaUrl, req.file.mimetype || 'video/mp4');

    const outcome = await botEngine.handleIncomingMessage({
      from: phone,
      text: caption,
      media: {
        filePath: req.file.path,
        fileName: req.file.originalname,
        sizeBytes: req.file.size,
        isSample: false,
      },
    });

    db.prepare(`
      INSERT INTO riwayat_pesan (nomor_whatsapp, arah, isi_pesan, media_url, media_type, jenis)
      VALUES (?, 'keluar', ?, ?, ?, 'simulator')
    `).run(
      phone,
      outcome.reply,
      outcome.mediaOut?.publicUrl || '',
      outcome.mediaOut?.mimeType || ''
    );

    return res.json({ ok: true, phone, outcome });
  });

  router.get('/trials', (_req, res) => {
    const rows = db.prepare('SELECT * FROM pendaftaran_trial ORDER BY id DESC').all();
    const enriched = rows.map((row) => ({
      ...row,
      kategori_label: getCategoryMeta(row.kategori_usaha).label,
    }));
    res.json({
      rows: enriched,
      summary: {
        total: enriched.length,
        trialCount: enriched.filter((r) => r.paket_minat === 'trial_3_hari').length,
        paidInterestCount: enriched.filter((r) => r.paket_minat !== 'trial_3_hari').length,
      },
    });
  });

  router.post('/trials', (req, res) => {
    const namaUsaha = String(req.body?.nama_usaha || '').trim();
    const nomorWa = normalizePhone(req.body?.nomor_whatsapp || '');
    const catKey = resolveCategoryKey(req.body?.kategori_usaha) || 'kustom';
    const paketMinat = ['trial_3_hari', 'paket_hemat', 'paket_pro'].includes(req.body?.paket_minat)
      ? req.body.paket_minat
      : 'trial_3_hari';

    if (!namaUsaha) {
      return res.status(400).json({ ok: false, error: 'Nama usaha wajib diisi.' });
    }

    const result = db
      .prepare(`
        INSERT INTO pendaftaran_trial (nomor_whatsapp, nama_usaha, kategori_usaha, paket_minat, status, sumber)
        VALUES (?, ?, ?, ?, 'terdaftar', 'web')
      `)
      .run(nomorWa, namaUsaha, catKey, paketMinat);

    const inserted = db.prepare('SELECT * FROM pendaftaran_trial WHERE id = ?').get(Number(result.lastInsertRowid));
    return res.status(201).json({ ok: true, row: inserted });
  });

  router.delete('/trials/:id', (req, res) => {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      return res.status(400).json({ ok: false, error: 'ID tidak valid.' });
    }
    db.prepare('DELETE FROM pendaftaran_trial WHERE id = ?').run(id);
    return res.json({ ok: true });
  });

  return router;
}

module.exports = { createApiRouter };
