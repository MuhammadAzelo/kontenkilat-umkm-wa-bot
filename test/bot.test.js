const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { createApp } = require('../src/app');

function makeTempConfig() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kontenkilat-univ-test-'));
  return {
    tmpDir,
    config: {
      rootDir: path.resolve(__dirname, '..'),
      dataDir: tmpDir,
      uploadsDir: path.join(tmpDir, 'uploads'),
      outputsDir: path.join(tmpDir, 'outputs'),
      dbPath: path.join(tmpDir, 'test.db'),
      port: 0,
      tz: 'Asia/Jakarta',
      waMode: 'simulator',
      waBotNumber: '6281234567890',
      waAuthDir: path.join(tmpDir, 'wa-auth'),
      waApiVersion: 'v22.0',
      waPhoneNumberId: '',
      waAccessToken: '',
      waVerifyToken: 'verify-secret',
      waAppSecret: 'app-secret',
      geminiApiKey: '',
      geminiModel: 'gemini-helium',
      morningCron: '0 8 * * *',
      enableCron: false,
    },
  };
}

test('Alur universal semua usaha: daftar Bengkel (Jasa), acak ide + sudut kamera, sampel, proses FFmpeg 9:16, !paket, dan !trial', async (t) => {
  const { tmpDir, config } = makeTempConfig();
  const { botEngine, db } = createApp(config, { disableBaileys: true });

  t.after(() => {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  const phone = '628123400011';

  const r1 = await botEngine.handleIncomingMessage({ from: phone, text: '!daftar' });
  assert.equal(r1.command, 'daftar_mulai');
  assert.match(r1.reply, /Kuliner \/ Makanan/);
  assert.match(r1.reply, /Jasa \/ Bengkel \/ Salon/);

  const r2 = await botEngine.handleIncomingMessage({ from: phone, text: 'Bengkel Maju Jaya' });
  assert.equal(r2.command, 'daftar_step_kategori');

  const r3 = await botEngine.handleIncomingMessage({ from: phone, text: '4' });
  assert.equal(r3.command, 'daftar_selesai');
  assert.match(r3.reply, /Bengkel Maju Jaya/);
  assert.match(r3.reply, /Sudut:/);

  const rIde = await botEngine.handleIncomingMessage({ from: phone, text: '!ide' });
  assert.equal(rIde.command, 'ide_baru');
  assert.match(rIde.reply, /Tips Praktis Universal/);

  const rTeks = await botEngine.handleIncomingMessage({ from: phone, text: '!teks SERVIS CEPAT BENGKEL MAJU JAYA' });
  assert.equal(rTeks.command, 'teks_diubah');

  const rSampel = await botEngine.handleIncomingMessage({ from: phone, text: '!sampel' });
  assert.equal(rSampel.command, 'video_diterima');
  assert.match(rSampel.reply, /1\/4 klip selesai/);

  const rProses = await botEngine.handleIncomingMessage({ from: phone, text: '!proses' });
  assert.equal(rProses.command, 'proses_selesai');
  assert.ok(rProses.mediaOut && rProses.mediaOut.type === 'video');
  assert.ok(fs.existsSync(rProses.mediaOut.filePath));
  assert.ok(fs.statSync(rProses.mediaOut.filePath).size > 5000);

  // Kirim video langsung dengan caption !proses dalam 1 pesan harus langsung merender hasil.
  const oneStepVideo = await botEngine.handleIncomingMessage({
    from: phone,
    text: '!proses',
    media: { filePath: rProses.mediaOut.filePath, fileName: 'langsung.mp4', sizeBytes: 10000, isSample: false },
  });
  assert.equal(oneStepVideo.command, 'proses_selesai');
  assert.ok(oneStepVideo.mediaOut && fs.existsSync(oneStepVideo.mediaOut.filePath));

  const rPaket = await botEngine.handleIncomingMessage({ from: phone, text: '!paket' });
  assert.equal(rPaket.command, 'paket_info');
  assert.match(rPaket.reply, /Shiddiq/);
  assert.match(rPaket.reply, /Rp50\.000/);
  assert.match(rPaket.reply, /Rp100\.000/);

  const t1 = await botEngine.handleIncomingMessage({ from: phone, text: '!trial' });
  assert.equal(t1.command, 'trial_mulai');
  const t2 = await botEngine.handleIncomingMessage({ from: phone, text: '1' });
  assert.equal(t2.command, 'trial_selesai');

  const trials = db.prepare('SELECT * FROM pendaftaran_trial').all();
  assert.equal(trials.length, 1);
  assert.equal(trials[0].nama_usaha, 'Bengkel Maju Jaya');
  assert.equal(trials[0].kategori_usaha, 'jasa');
  assert.equal(trials[0].paket_minat, 'trial_3_hari');
  assert.equal(trials[0].sumber, 'wa');
});

test('Ganti kategori cepat (!kategori), scheduler 08.00 WIB anti-duplikat, API trials, dan webhook Meta', async (t) => {
  const { tmpDir, config } = makeTempConfig();
  const { app, db, botEngine, schedulerService } = createApp(config, { disableBaileys: true });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  const phone = '628199900022';
  const katRes = await botEngine.handleIncomingMessage({ from: phone, text: '!kategori fashion' });
  assert.equal(katRes.command, 'kategori_diubah');
  assert.match(katRes.reply, /Fashion \/ Aksesoris \/ Ritel/);

  const firstRun = await schedulerService.runMorningBroadcast({ force: false });
  assert.equal(firstRun.terkirim, 1);
  const secondRun = await schedulerService.runMorningBroadcast({ force: false });
  assert.equal(secondRun.dilewati, 1);
  assert.equal(secondRun.terkirim, 0);

  const verifyRes = await fetch(
    `${baseUrl}/webhook?hub.mode=subscribe&hub.verify_token=verify-secret&hub.challenge=UNIV123`
  );
  assert.equal(verifyRes.status, 200);
  assert.equal(await verifyRes.text(), 'UNIV123');

  const bodyStr = JSON.stringify({
    entry: [{ changes: [{ value: { messages: [{ from: phone, text: { body: '!paket' } }] } }] }],
  });
  const sig = 'sha256=' + crypto.createHmac('sha256', 'app-secret').update(bodyStr).digest('hex');
  const hookRes = await fetch(`${baseUrl}/webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': sig },
    body: bodyStr,
  });
  assert.equal(hookRes.status, 200);

  const createTrial = await fetch(`${baseUrl}/api/trials`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nama_usaha: 'Kopi Senja',
      kategori_usaha: 'minuman',
      nomor_whatsapp: '081234567890',
      paket_minat: 'paket_pro',
    }),
  });
  assert.equal(createTrial.status, 201);

  const listTrials = await fetch(`${baseUrl}/api/trials`);
  const listData = await listTrials.json();
  assert.equal(listData.summary.total, 1);
  assert.equal(listData.summary.paidInterestCount, 1);
});

test('Filter pesan grup dan DM aman (WA_PREFIX_ONLY): obrolan pribadi biasa diabaikan, perintah ! tetap dibalas', () => {
  const { resolveSenderPhone, shouldHandleMessage, shouldHandleGroupMessage } = require('../src/services/baileysClient');

  const sender = resolveSenderPhone({
    key: {
      remoteJid: '120363000000000@g.us',
      participant: '6281234567890@s.whatsapp.net',
    },
  });
  assert.equal(sender, '6281234567890');

  assert.equal(shouldHandleGroupMessage({ text: '!kategori jasa', isVideo: false, hasPendingFlow: false }), true);
  assert.equal(shouldHandleGroupMessage({ text: 'Obrolan biasa grup', isVideo: false, hasPendingFlow: false }), false);
  assert.equal(shouldHandleGroupMessage({ text: '4', isVideo: false, hasPendingFlow: true }), true);
  assert.equal(shouldHandleGroupMessage({ text: '', isVideo: true, hasPendingFlow: false }), false);
  assert.equal(shouldHandleGroupMessage({ text: 'adegan 2', isVideo: true, hasPendingFlow: false }), true);

  // DM with WA_PREFIX_ONLY=true ignores normal personal chats and random videos.
  assert.equal(shouldHandleMessage({ text: 'itu nyoba yg vid, vid bebas apa', isVideo: false, hasPendingFlow: false, isGroup: false, prefixOnly: true }), false);
  assert.equal(shouldHandleMessage({ text: '!daftar', isVideo: false, hasPendingFlow: false, isGroup: false, prefixOnly: true }), true);
  assert.equal(shouldHandleMessage({ text: 'Bengkel Maju', isVideo: false, hasPendingFlow: true, isGroup: false, prefixOnly: true }), true);
  assert.equal(shouldHandleMessage({ text: '', isVideo: true, hasPendingFlow: false, isGroup: false, prefixOnly: true }), false);
  assert.equal(shouldHandleMessage({ text: 'adegan 1', isVideo: true, hasPendingFlow: false, isGroup: false, prefixOnly: true }), true);
});
