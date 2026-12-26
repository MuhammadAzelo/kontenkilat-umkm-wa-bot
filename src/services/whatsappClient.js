const { normalizePhone } = require('../utils/phone');

function createWhatsAppClient({ db, config, baileysClient = null }) {
  async function sendTextMessage(to, text, options = {}) {
    const phone = normalizePhone(to);
    if (!phone) {
      return { ok: false, status: 'gagal', error: 'Nomor tujuan kosong.' };
    }

    if (config.waMode === 'baileys' && baileysClient && baileysClient.getStatus().isReady) {
      return baileysClient.sendTextMessage(phone, text, options);
    }

    if (config.waMode === 'cloud_api' && config.waPhoneNumberId && config.waAccessToken) {
      try {
        const endpoint = `https://graph.facebook.com/${config.waApiVersion}/${config.waPhoneNumberId}/messages`;
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${config.waAccessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: phone,
            type: 'text',
            text: { body: text },
          }),
        });

        const payload = await response.json();
        if (!response.ok) {
          return {
            ok: false,
            mode: 'cloud_api',
            status: 'gagal',
            error: payload?.error?.message || `HTTP ${response.status}`,
          };
        }

        db.prepare(`
          INSERT INTO riwayat_pesan (nomor_whatsapp, arah, isi_pesan, jenis)
          VALUES (?, 'keluar', ?, ?)
        `).run(phone, text, options.jenis || 'cloud_api');

        return {
          ok: true,
          mode: 'cloud_api',
          status: 'terkirim',
          messageId: payload?.messages?.[0]?.id || '',
        };
      } catch (err) {
        return {
          ok: false,
          mode: 'cloud_api',
          status: 'gagal',
          error: err.message || 'Gagal menghubungi Meta Cloud API.',
        };
      }
    }

    // Fallback to local simulator history when Baileys is offline or mode is simulator.
    db.prepare(`
      INSERT INTO riwayat_pesan (nomor_whatsapp, arah, isi_pesan, jenis)
      VALUES (?, 'keluar', ?, ?)
    `).run(phone, text, options.jenis || 'simulator');

    return {
      ok: true,
      mode: 'simulator',
      status: 'tersimulasi',
      messageId: `sim_${Date.now()}`,
    };
  }

  return { sendTextMessage };
}

module.exports = { createWhatsAppClient };
