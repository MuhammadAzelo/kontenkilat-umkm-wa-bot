const { config } = require('./config');
const { createApp } = require('./app');
const { startCronJobs } = require('./services/cronRunner');

const { app, baileysClient, schedulerService } = createApp(config);
const cronHandle = startCronJobs({ config, schedulerService });

const server = app.listen(config.port, () => {
  console.log(`[KontenKilat UMKM] Server berjalan di http://localhost:${config.port}`);
  console.log(`[KontenKilat UMKM] Mode WA: ${config.waMode} | Gemini AI: ${config.geminiApiKey ? config.geminiModel : 'fallback lokal (set GEMINI_API_KEY di .env)'}`);

  if (config.waMode === 'baileys' && baileysClient) {
    baileysClient.connect().catch((err) => {
      console.error('[KontenKilat UMKM] Gagal auto-connect Baileys:', err.message);
    });
  }
});

function shutdown() {
  cronHandle.stop();
  if (baileysClient) {
    baileysClient.disconnect().catch(() => {});
  }
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
