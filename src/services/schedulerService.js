const { getTodayWib } = require('../utils/date');
const { formatMorningPackageMessage } = require('./messageFormatter');

function createSchedulerService({ db, botEngine, whatsappClient, logger = console }) {
  async function runMorningBroadcast({ force = false, targetPhone = '' } = {}) {
    const todayWib = getTodayWib();
    const profiles = targetPhone
      ? db.prepare('SELECT * FROM umkm_profiles WHERE nomor_whatsapp = ?').all(targetPhone)
      : db.prepare('SELECT * FROM umkm_profiles WHERE aktif_paket_pagi = 1').all();

    const summary = {
      tanggalWib: todayWib,
      totalTarget: profiles.length,
      terkirim: 0,
      dilewati: 0,
      gagal: 0,
      rincian: [],
    };

    for (const profile of profiles) {
      if (!force) {
        const alreadySent = db
          .prepare('SELECT id FROM riwayat_pengiriman WHERE nomor_whatsapp = ? AND tanggal_wib = ?')
          .get(profile.nomor_whatsapp, todayWib);
        if (alreadySent) {
          summary.dilewati += 1;
          summary.rincian.push({
            nomor: profile.nomor_whatsapp,
            kedai: profile.nama_kedai,
            status: 'dilewati',
          });
          continue;
        }
      }

      try {
        const { session, aiSource } = await botEngine.createNewSession(profile.nomor_whatsapp, profile);
        const text = formatMorningPackageMessage({ profile, session, clipCount: 0, aiSource });
        const sendResult = await whatsappClient.sendTextMessage(profile.nomor_whatsapp, text, {
          jenis: 'paket_pagi',
        });

        const statusLabel = sendResult.ok ? sendResult.status : 'gagal';
        db.prepare(`
          INSERT INTO riwayat_pengiriman (nomor_whatsapp, tanggal_wib, status, detail)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(nomor_whatsapp, tanggal_wib) DO UPDATE SET
            status = excluded.status,
            detail = excluded.detail,
            created_at = datetime('now')
        `).run(profile.nomor_whatsapp, todayWib, statusLabel, sendResult.error || sendResult.mode || '');

        if (sendResult.ok) {
          summary.terkirim += 1;
        } else {
          summary.gagal += 1;
        }

        summary.rincian.push({
          nomor: profile.nomor_whatsapp,
          kedai: profile.nama_kedai,
          status: statusLabel,
          mode: sendResult.mode,
          error: sendResult.error || '',
        });
      } catch (err) {
        logger.error(`[Scheduler] Gagal kirim paket pagi ke ${profile.nomor_whatsapp}:`, err.message);
        summary.gagal += 1;
        summary.rincian.push({
          nomor: profile.nomor_whatsapp,
          kedai: profile.nama_kedai,
          status: 'gagal',
          error: err.message,
        });
      }
    }

    return summary;
  }

  return { runMorningBroadcast };
}

module.exports = { createSchedulerService };
