const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const { createDatabase } = require('./db/database');
const { createAiService } = require('./services/aiService');
const { createBotEngine } = require('./services/botEngine');
const { createBaileysClient } = require('./services/baileysClient');
const { createWhatsAppClient } = require('./services/whatsappClient');
const { createSchedulerService } = require('./services/schedulerService');
const { createApiRouter } = require('./routes/api');
const { createWebhookRouter } = require('./routes/webhook');

function createApp(customConfig, options = {}) {
  const config = customConfig;
  fs.mkdirSync(config.uploadsDir, { recursive: true });
  fs.mkdirSync(config.outputsDir, { recursive: true });

  const db = createDatabase(config.dbPath);
  const aiService = options.aiService || createAiService({ config });
  const botEngine = createBotEngine({ db, config, aiService });
  const baileysClient =
    options.disableBaileys || config.waMode === 'simulator'
      ? null
      : createBaileysClient({ db, config, botEngine });

  const whatsappClient = createWhatsAppClient({ db, config, baileysClient });
  const schedulerService = createSchedulerService({ db, botEngine, whatsappClient });

  const app = express();

  // Keep rawBody buffer for Meta webhook HMAC signature validation.
  app.use(
    express.json({
      limit: '5mb',
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      },
    })
  );

  app.use('/media/uploads', express.static(config.uploadsDir));
  app.use('/media/outputs', express.static(config.outputsDir));
  app.use('/webhook', createWebhookRouter({ config, botEngine, whatsappClient }));
  app.use('/api', createApiRouter({ db, config, aiService, botEngine, baileysClient, schedulerService }));
  app.use(express.static(path.resolve(__dirname, '..', 'public')));

  app.use((err, _req, res, _next) => {
    const status = err.status || 500;
    res.status(status).json({ ok: false, error: err.message || 'Terjadi kesalahan pada server.' });
  });

  return {
    app,
    db,
    aiService,
    botEngine,
    baileysClient,
    whatsappClient,
    schedulerService,
  };
}

module.exports = { createApp };
