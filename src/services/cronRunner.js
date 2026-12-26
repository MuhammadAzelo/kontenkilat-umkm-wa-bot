const cron = require('node-cron');

function startCronJobs({ config, schedulerService, logger = console }) {
  if (!config.enableCron) {
    return { stop: () => {} };
  }

  const task = cron.schedule(
    config.morningCron,
    async () => {
      try {
        const res = await schedulerService.runMorningBroadcast({ force: false });
        logger.log(`[Cron 09.00 WIB] Paket pagi selesai: terkirim=${res.terkirim}, dilewati=${res.dilewati}, gagal=${res.gagal}`);
      } catch (err) {
        logger.error('[Cron] Gagal menjalankan paket pagi:', err.message);
      }
    },
    { timezone: config.tz || 'Asia/Jakarta' }
  );

  return {
    stop: () => task.stop(),
  };
}

module.exports = { startCronJobs };
