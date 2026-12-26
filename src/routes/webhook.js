const crypto = require('node:crypto');
const express = require('express');

function verifyMetaSignature(rawBody, signatureHeader, appSecret) {
  if (!appSecret) return true;
  if (!signatureHeader || !signatureHeader.startsWith('sha256=')) return false;
  const expected =
    'sha256=' +
    crypto.createHmac('sha256', appSecret).update(rawBody || Buffer.alloc(0)).digest('hex');
  const a = Buffer.from(signatureHeader);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function createWebhookRouter({ config, botEngine, whatsappClient, logger = console }) {
  const router = express.Router();

  router.get('/', (req, res) => {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (mode === 'subscribe' && token === config.waVerifyToken) {
      return res.status(200).send(challenge);
    }
    return res.sendStatus(403);
  });

  router.post('/', async (req, res) => {
    const signature = req.get('X-Hub-Signature-256');
    if (!verifyMetaSignature(req.rawBody, signature, config.waAppSecret)) {
      return res.status(401).json({ error: 'Signature webhook tidak valid.' });
    }

    const entries = req.body?.entry || [];
    for (const entry of entries) {
      for (const change of entry?.changes || []) {
        const messages = change?.value?.messages || [];
        for (const msg of messages) {
          const from = msg?.from;
          const text = msg?.text?.body || msg?.video?.caption || '';
          if (!from || !text) continue;

          try {
            const outcome = await botEngine.handleIncomingMessage({ from, text });
            await whatsappClient.sendTextMessage(from, outcome.reply, { jenis: 'cloud_api' });
          } catch (err) {
            logger.error('[Webhook] Gagal memproses pesan:', err.message);
          }
        }
      }
    }

    return res.status(200).json({ ok: true });
  });

  return router;
}

module.exports = { createWebhookRouter, verifyMetaSignature };
