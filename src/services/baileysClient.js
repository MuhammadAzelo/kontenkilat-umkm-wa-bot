const fs = require('node:fs');
const path = require('node:path');
const pino = require('pino');
const QRCode = require('qrcode');
const { normalizePhone } = require('../utils/phone');

function unwrapMessage(message) {
  if (!message) return null;
  if (message.ephemeralMessage?.message) return unwrapMessage(message.ephemeralMessage.message);
  if (message.viewOnceMessage?.message) return unwrapMessage(message.viewOnceMessage.message);
  if (message.viewOnceMessageV2?.message) return unwrapMessage(message.viewOnceMessageV2.message);
  if (message.deviceSentMessage?.message) return unwrapMessage(message.deviceSentMessage.message);
  if (message.documentWithCaptionMessage?.message) {
    return unwrapMessage(message.documentWithCaptionMessage.message);
  }
  return message;
}

function extractMessageText(rawMessage) {
  const message = unwrapMessage(rawMessage);
  if (!message) return '';
  if (message.conversation) return message.conversation;
  if (message.extendedTextMessage?.text) return message.extendedTextMessage.text;
  if (message.imageMessage?.caption) return message.imageMessage.caption;
  if (message.videoMessage?.caption) return message.videoMessage.caption;
  if (message.buttonsResponseMessage?.selectedDisplayText) {
    return message.buttonsResponseMessage.selectedDisplayText;
  }
  if (message.listResponseMessage?.title) return message.listResponseMessage.title;
  return '';
}

function hasVideoAttachment(rawMessage) {
  const message = unwrapMessage(rawMessage);
  return Boolean(message?.videoMessage);
}

function resolveSenderPhone(msg) {
  const key = msg?.key || {};
  const candidates = [key.participantAlt, key.participant, key.remoteJidAlt, key.remoteJid];
  for (const jid of candidates) {
    if (typeof jid === 'string' && jid.endsWith('@s.whatsapp.net')) {
      return normalizePhone(jid.split('@')[0]);
    }
  }
  const fallback = key.participant || key.remoteJid || '';
  if (typeof fallback === 'string') {
    return normalizePhone(fallback.split('@')[0]);
  }
  return '';
}

function shouldHandleMessage({ text, isVideo, hasPendingFlow, isGroup, prefixOnly = true }) {
  if (!isGroup && !prefixOnly) return true;
  const trimmed = String(text || '').trim();
  if (trimmed.startsWith('!') || trimmed.startsWith('/')) return true;
  if (hasPendingFlow && trimmed.length > 0) return true;
  if (isVideo && /(?:^!|\badegan\b|\bklip\b|\bshot\b)/i.test(trimmed)) return true;
  return false;
}

function shouldHandleGroupMessage({ text, isVideo, hasPendingFlow }) {
  return shouldHandleMessage({ text, isVideo, hasPendingFlow, isGroup: true, prefixOnly: true });
}

function createBaileysClient({ db, config, botEngine, logger = console }) {
  let sock = null;
  let status = 'disconnected';
  let qrRaw = null;
  let qrDataUrl = null;
  let connectedUser = null;
  let lastError = '';
  let lastPairingCode = '';
  let isConnecting = false;
  let manualStop = false;
  let reconnectTimer = null;
  const sentMessageIds = new Set();

  function trackSentMessage(result) {
    const id = result?.key?.id;
    if (!id) return;
    sentMessageIds.add(id);
    if (sentMessageIds.size > 300) {
      const oldest = sentMessageIds.values().next().value;
      sentMessageIds.delete(oldest);
    }
  }

  function logMessage(phone, arah, text, { mediaUrl = '', mediaType = '', jenis = 'whatsapp' } = {}) {
    if (!db || !phone) return;
    try {
      db.prepare(`
        INSERT INTO riwayat_pesan (nomor_whatsapp, arah, isi_pesan, media_url, media_type, jenis)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(normalizePhone(phone), arah, text || '', mediaUrl, mediaType, jenis);
    } catch {
      // Do not interrupt delivery if message logging fails.
    }
  }

  function getStatus() {
    return {
      status,
      botNumber: config.waBotNumber || '',
      connectedUser,
      qrDataUrl,
      lastPairingCode,
      lastError,
      isReady: status === 'connected' && Boolean(sock),
    };
  }

  async function connect() {
    if (isConnecting || status === 'connected') {
      return getStatus();
    }

    const wasLoggedOut = status === 'logged_out';
    isConnecting = true;
    manualStop = false;
    lastError = '';
    status = 'connecting';
    clearTimeout(reconnectTimer);

    if (wasLoggedOut) {
      try {
        fs.rmSync(config.waAuthDir, { recursive: true, force: true });
      } catch {
        // Ignore cleanup errors before fresh QR login.
      }
    }

    try {
      const baileys = await import('@whiskeysockets/baileys');
      const makeWASocket = baileys.default || baileys.makeWASocket;
      const {
        useMultiFileAuthState,
        DisconnectReason,
        fetchLatestBaileysVersion,
        downloadMediaMessage,
      } = baileys;

      fs.mkdirSync(config.waAuthDir, { recursive: true });
      const { state, saveCreds } = await useMultiFileAuthState(config.waAuthDir);

      let version;
      try {
        const latest = await fetchLatestBaileysVersion();
        version = latest.version;
      } catch {
        version = undefined;
      }

      sock = makeWASocket({
        version,
        auth: state,
        logger: pino({ level: 'silent' }),
        printQRInTerminal: false,
        browser: ['KontenKilat UMKM Bot', 'Chrome', '1.0.0'],
        markOnlineOnConnect: false,
      });

      sock.ev.on('creds.update', saveCreds);

      sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          qrRaw = qr;
          status = 'qr';
          lastPairingCode = '';
          try {
            qrDataUrl = await QRCode.toDataURL(qr, { width: 280, margin: 2 });
            const terminalQr = await QRCode.toString(qr, { type: 'terminal', small: true });
            logger.log(`\n[KontenKilat WA] Scan QR berikut dari WhatsApp > Perangkat Tertaut:\n${terminalQr}`);
          } catch (err) {
            lastError = err.message || 'Gagal membuat gambar QR code.';
          }
        }

        if (connection === 'open') {
          status = 'connected';
          qrRaw = null;
          qrDataUrl = null;
          lastPairingCode = '';
          lastError = '';
          connectedUser = {
            id: sock?.user?.id || '',
            name: sock?.user?.name || '',
            phone: normalizePhone((sock?.user?.id || '').split(':')[0].split('@')[0]),
          };
          logger.log(`[KontenKilat WA] Terhubung sebagai ${connectedUser.phone || connectedUser.id}`);
        }

        if (connection === 'close') {
          const statusCode =
            lastDisconnect?.error?.output?.statusCode ||
            lastDisconnect?.error?.statusCode;
          const loggedOut = statusCode === DisconnectReason?.loggedOut;

          sock = null;
          connectedUser = null;
          qrRaw = null;
          qrDataUrl = null;

          if (loggedOut) {
            status = 'logged_out';
            lastError = 'Sesi WhatsApp keluar. Klik Hubungkan / Tampilkan QR untuk membuat QR baru.';
            try {
              fs.rmSync(config.waAuthDir, { recursive: true, force: true });
            } catch {
              // Ignore auth cleanup errors.
            }
            logger.log('[KontenKilat WA] Sesi keluar (logged out), kredensial lama dibersihkan.');
            return;
          }

          status = 'disconnected';
          if (!manualStop) {
            lastError = lastDisconnect?.error?.message || 'Koneksi terputus, mencoba hubungkan ulang...';
            reconnectTimer = setTimeout(() => {
              connect().catch(() => {});
            }, 4000);
          }
        }
      });

      sock.ev.on('messages.upsert', async (event) => {
        if (event.type !== 'notify' || !Array.isArray(event.messages)) return;

        for (const msg of event.messages) {
          if (!msg?.key) continue;
          if (msg.key.id && sentMessageIds.has(msg.key.id)) continue;

          const jid = msg.key.remoteJid || '';
          if (!jid || jid === 'status@broadcast' || jid.endsWith('@newsletter')) {
            continue;
          }

          const isGroup = jid.endsWith('@g.us');
          const text = extractMessageText(msg.message).trim();
          const isVideo = hasVideoAttachment(msg.message);
          if (!text && !isVideo) continue;

          // Allow the bot owner to test explicit !commands from their own phone without looping.
          if (msg.key.fromMe) {
            const isExplicitCommand = text.startsWith('!') || text.startsWith('/');
            const isSelfVideoCmd = isVideo && /(?:^!|\badegan\b|\bklip\b)/i.test(text);
            if (!isExplicitCommand && !isSelfVideoCmd) continue;
          }

          const senderPhone = msg.key.fromMe
            ? connectedUser?.phone || normalizePhone(config.waBotNumber) || 'owner'
            : resolveSenderPhone(msg);
          if (!senderPhone) continue;

          const pending = typeof botEngine.hasPendingFlow === 'function' && botEngine.hasPendingFlow(senderPhone);
          const prefixOnly = config.waPrefixOnly !== false;
          if (!shouldHandleMessage({ text, isVideo, hasPendingFlow: pending, isGroup, prefixOnly })) {
            continue;
          }

          let media = null;
          if (isVideo) {
            try {
              fs.mkdirSync(config.uploadsDir, { recursive: true });
              const buffer = await downloadMediaMessage(
                msg,
                'buffer',
                {},
                { logger: pino({ level: 'silent' }), reuploadRequest: sock.updateMediaMessage }
              );
              const fileName = `wa_${senderPhone}_${Date.now()}.mp4`;
              const filePath = path.join(config.uploadsDir, fileName);
              fs.writeFileSync(filePath, buffer);
              media = {
                filePath,
                fileName,
                sizeBytes: buffer.length,
                isSample: false,
              };
            } catch (err) {
              logger.error('[KontenKilat WA] Gagal unduh video masuk:', err.message);
              await sock.sendMessage(jid, {
                text: 'Maaf, video gagal diunduh. Coba kirim ulang klip dalam ukuran lebih ringan (maks 15 detik).',
              });
              continue;
            }
          }

          logMessage(senderPhone, 'masuk', text || '[Video mentah dikirim]', {
            mediaUrl: media ? `/media/uploads/${media.fileName}` : '',
            mediaType: media ? 'video/mp4' : '',
            jenis: 'whatsapp',
          });

          if (/^!?proses\b/i.test(text)) {
            const waitRes = await sock.sendMessage(jid, {
              text: 'Sedang memproses video kamu: meredam bising jalanan, memotong jeda, dan menyusun rasio 9:16. Tunggu sebentar...',
            });
            trackSentMessage(waitRes);
          }

          const outcome = await botEngine.handleIncomingMessage({
            from: senderPhone,
            text,
            media,
          });

          try {
            if (outcome.mediaOut && outcome.mediaOut.type === 'video' && fs.existsSync(outcome.mediaOut.filePath)) {
              const sent = await sock.sendMessage(jid, {
                video: fs.readFileSync(outcome.mediaOut.filePath),
                mimetype: 'video/mp4',
                caption: outcome.mediaOut.caption || outcome.reply,
              });
              trackSentMessage(sent);
              logMessage(senderPhone, 'keluar', outcome.reply, {
                mediaUrl: outcome.mediaOut.publicUrl || '',
                mediaType: 'video/mp4',
                jenis: isGroup ? 'balasan_grup' : 'balasan_wa',
              });
            } else {
              const sent = await sock.sendMessage(jid, { text: outcome.reply });
              trackSentMessage(sent);
              logMessage(senderPhone, 'keluar', outcome.reply, {
                jenis: isGroup ? 'balasan_grup' : 'balasan_wa',
              });
            }
            logger.log(`[WA ${isGroup ? 'GRUP' : 'DM'}] ${senderPhone}: "${text || '[video]'}" -> ${outcome.command}`);
          } catch (err) {
            logger.error(`[WA] Gagal membalas ke ${senderPhone}:`, err.message);
          }
        }
      });

      return getStatus();
    } catch (err) {
      status = 'disconnected';
      lastError = err.message || 'Gagal memulai koneksi WhatsApp Baileys.';
      logger.error('[KontenKilat WA] Error koneksi:', lastError);
      return getStatus();
    } finally {
      isConnecting = false;
    }
  }

  async function requestPairingCode(phoneInput) {
    const cleanPhone = normalizePhone(phoneInput || config.waBotNumber);
    if (!cleanPhone) {
      return { ok: false, error: 'Masukkan nomor WhatsApp yang valid (contoh: 081234567890).' };
    }
    if (status === 'connected') {
      return { ok: false, error: 'WhatsApp sudah terhubung.' };
    }

    if (!sock) {
      await connect();
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }

    if (!sock || typeof sock.requestPairingCode !== 'function') {
      return { ok: false, error: 'Socket WhatsApp belum siap. Tunggu beberapa detik lalu coba lagi.' };
    }

    try {
      const code = await sock.requestPairingCode(cleanPhone);
      lastPairingCode = code;
      status = 'qr';
      lastError = '';
      return { ok: true, code, phone: cleanPhone };
    } catch (err) {
      lastError = err.message || 'Gagal meminta kode pairing.';
      return { ok: false, error: lastError };
    }
  }

  async function sendTextMessage(to, text, options = {}) {
    const phone = normalizePhone(to);
    if (!phone) {
      return { ok: false, mode: 'baileys', status: 'gagal', error: 'Nomor tujuan tidak valid.' };
    }
    if (status !== 'connected' || !sock) {
      return {
        ok: false,
        mode: 'baileys',
        status: 'gagal',
        error: 'Bot WhatsApp belum terhubung. Scan QR atau gunakan kode pairing terlebih dahulu.',
      };
    }

    try {
      const jid = `${phone}@s.whatsapp.net`;
      const result = await sock.sendMessage(jid, { text });
      logMessage(phone, 'keluar', text, { jenis: options.jenis || 'paket_pagi' });
      return {
        ok: true,
        mode: 'baileys',
        status: 'terkirim',
        messageId: result?.key?.id || '',
      };
    } catch (err) {
      return {
        ok: false,
        mode: 'baileys',
        status: 'gagal',
        error: err.message || 'Gagal mengirim pesan melalui WhatsApp.',
      };
    }
  }

  async function disconnect() {
    manualStop = true;
    clearTimeout(reconnectTimer);
    if (sock) {
      try {
        sock.end(new Error('Manual disconnect'));
      } catch {
        // Ignore close errors.
      }
      sock = null;
    }
    status = 'disconnected';
    connectedUser = null;
    qrRaw = null;
    qrDataUrl = null;
    lastPairingCode = '';
    return getStatus();
  }

  async function logout() {
    manualStop = true;
    clearTimeout(reconnectTimer);
    if (sock) {
      try {
        await sock.logout();
      } catch {
        // Ignore logout errors if already closed.
      }
      sock = null;
    }
    try {
      fs.rmSync(config.waAuthDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors.
    }
    status = 'logged_out';
    connectedUser = null;
    qrRaw = null;
    qrDataUrl = null;
    lastPairingCode = '';
    lastError = '';
    return getStatus();
  }

  return {
    connect,
    disconnect,
    logout,
    requestPairingCode,
    sendTextMessage,
    getStatus,
    hasPendingQr: () => Boolean(qrRaw),
  };
}

module.exports = {
  createBaileysClient,
  extractMessageText,
  hasVideoAttachment,
  resolveSenderPhone,
  shouldHandleMessage,
  shouldHandleGroupMessage,
};
