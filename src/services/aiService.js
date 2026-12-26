const { getCategoryMeta, getFallbackIdea } = require('../data/presets');

const IDEA_JSON_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    desc: { type: 'string' },
    overlayText: { type: 'string' },
    caption: { type: 'string' },
    shots: {
      type: 'array',
      minItems: 4,
      maxItems: 4,
      items: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          title: { type: 'string' },
          duration: { type: 'integer' },
          angle: { type: 'string' },
          instruction: { type: 'string' },
        },
        required: ['id', 'title', 'duration', 'angle', 'instruction'],
      },
    },
  },
  required: ['title', 'desc', 'overlayText', 'caption', 'shots'],
};

function sanitizeEmDash(text) {
  return String(text || '').replace(/\s*\u2014\s*/g, ', ').trim();
}

function createAiService({ config, logger = console }) {
  let client = null;
  let sdkLoaded = false;

  async function getClient() {
    if (!config.geminiApiKey) return null;
    if (client) return client;
    if (!sdkLoaded) {
      sdkLoaded = true;
      try {
        const { GoogleGenAI } = await import('@google/genai');
        client = new GoogleGenAI({ apiKey: config.geminiApiKey });
      } catch (err) {
        logger.error('[AI] Gagal memuat SDK @google/genai:', err.message);
        client = null;
      }
    }
    return client;
  }

  function isConfigured() {
    return Boolean(config.geminiApiKey);
  }

  async function generateContentIdea(profile, previousTitles = [], userTopic = '') {
    const ai = await getClient();
    if (!ai) {
      return {
        source: 'fallback',
        idea: getFallbackIdea(profile, previousTitles),
      };
    }

    const cat = getCategoryMeta(profile.kategori_usaha);
    const systemInstruction = [
      'Kamu adalah KontenKilat Bot, asisten produksi video promosi harian universal untuk semua jenis UMKM Indonesia (kuliner, minuman, fashion, jasa/bengkel/salon, elektronik/toko, maupun usaha kustom).',
      'Buat ide video vertikal 9:16 yang bisa direkam kurang dari 15 menit tanpa dialog panjang dan tetap jernih walau di lingkungan bising.',
      'Setiap ide wajib memuat tepat 4 adegan singkat berdurasi 3 sampai 5 detik lengkap dengan sudut kamera (angle) dan instruksi praktis, maksimal 2x take per adegan.',
      'Gunakan bahasa Indonesia sopan, hangat, praktis, tanpa tanda pisah panjang (em dash).',
    ].join(' ');

    const promptLines = [
      `Nama usaha: ${profile.nama_kedai}`,
      `Kategori usaha: ${cat.label}`,
      profile.jenis_usaha ? `Detail produk/layanan: ${profile.jenis_usaha}` : '',
      userTopic ? `Permintaan tema khusus dari pemilik usaha: ${userTopic}` : '',
      previousTitles.length ? `Hindari mengulang judul ini: ${previousTitles.slice(0, 5).join('; ')}` : '',
      'Hasilkan JSON dengan field title, desc, overlayText (maks 7 kata singkat jelas untuk teks besar layar HP), caption (siap unggah Reels/TikTok lengkap 3 hashtag relevan), dan shots (array 4 adegan dengan id 1..4, title, duration 3..5, angle, instruction).',
    ].filter(Boolean);

    try {
      const interaction = await ai.interactions.create({
        model: config.geminiModel || 'gemini-helium',
        system_instruction: systemInstruction,
        input: promptLines.join('\n'),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: IDEA_JSON_SCHEMA,
        },
      });

      const parsed = JSON.parse(interaction.output_text || '{}');
      if (!parsed.title || !Array.isArray(parsed.shots) || parsed.shots.length !== 4) {
        throw new Error('Format JSON ide tidak lengkap');
      }

      return {
        source: 'gemini',
        idea: {
          title: sanitizeEmDash(parsed.title),
          desc: sanitizeEmDash(parsed.desc),
          overlayText: sanitizeEmDash(parsed.overlayText).slice(0, 56),
          caption: sanitizeEmDash(parsed.caption),
          shots: parsed.shots.map((shot, idx) => ({
            id: idx + 1,
            title: sanitizeEmDash(shot.title || `Klip ${idx + 1}`),
            duration: Math.max(3, Math.min(5, Number(shot.duration) || 4)),
            angle: sanitizeEmDash(shot.angle || 'Close-up POV'),
            instruction: sanitizeEmDash(shot.instruction),
          })),
        },
      };
    } catch (err) {
      logger.error('[AI] Gagal membuat ide lewat Gemini, memakai bank ide lokal:', err.message);
      return {
        source: 'fallback',
        idea: getFallbackIdea(profile, previousTitles),
      };
    }
  }

  async function generateCaption(profile, session, userHint = '') {
    const ai = await getClient();
    const cat = getCategoryMeta(profile.kategori_usaha);
    if (!ai) {
      const baseCaption = session?.caption || getFallbackIdea(profile).caption;
      return {
        source: 'fallback',
        caption: userHint ? `${baseCaption} (${userHint})` : baseCaption,
      };
    }

    try {
      const interaction = await ai.interactions.create({
        model: config.geminiModel || 'gemini-helium',
        system_instruction:
          'Kamu penulis caption Reels dan TikTok untuk berbagai jenis UMKM Indonesia. Tulis 2 kalimat jelas, jujur, menarik minat pelanggan lokal, tanpa em dash, ditambah 3-4 hashtag relevan.',
        input: [
          `Nama usaha: ${profile.nama_kedai}`,
          `Kategori: ${cat.label}`,
          session?.judul_ide ? `Konsep video: ${session.judul_ide}` : '',
          session?.overlay_text ? `Teks layar: ${session.overlay_text}` : '',
          userHint ? `Catatan tambahan pemilik: ${userHint}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
      });

      const output = sanitizeEmDash(interaction.output_text);
      if (!output) throw new Error('Caption kosong');
      return { source: 'gemini', caption: output };
    } catch (err) {
      logger.error('[AI] Gagal membuat caption Gemini:', err.message);
      return {
        source: 'fallback',
        caption: session?.caption || getFallbackIdea(profile).caption,
      };
    }
  }

  async function chatWithAssistant({ profile, session, userMessage, previousInteractionId }) {
    const ai = await getClient();
    const cat = getCategoryMeta(profile?.kategori_usaha);

    if (!ai) {
      const shopLabel = profile?.nama_kedai || 'usaha Anda';
      return {
        source: 'fallback',
        interactionId: previousInteractionId || '',
        reply: [
          `Assalamu'alaikum tim ${shopLabel}. Mode konsultasi AI bebas belum aktif saat ini, namun seluruh panduan dan pemroses video KontenKilat siap dipakai:`,
          '',
          '- *!daftar* atau *!kategori* : atur nama dan kategori usaha (Kuliner, Minuman, Fashion, Jasa, Elektronik, Kustom)',
          '- *!ide* : acak kartu panduan 4 adegan + sudut kamera',
          '- Kirim 1-4 klip video (beri keterangan *adegan 1* / *!klip*) atau ketik *!sampel*',
          '- *!proses* : jalankan AI Noise Reduction, Auto-Cut, dan Auto-Caption 9:16',
          '- *!paket* atau *!trial* : lihat paket transparan & daftar Uji Coba Gratis 3 Hari',
        ].join('\n'),
      };
    }

    const shotsSummary = session
      ? JSON.parse(session.shots_json || '[]')
          .map((s) => `${s.id}. ${s.title} (${s.duration}d, sudut ${s.angle || 'Close-up'}, ${s.done ? 'selesai' : 'belum'})`)
          .join('\n')
      : 'Belum ada sesi aktif hari ini.';

    const systemInstruction = [
      'Kamu adalah KontenKilat Bot, asisten WhatsApp universal untuk semua jenis UMKM Indonesia.',
      'Tugasmu membantu pemilik atau tim kecil UMKM membuat video promosi harian kurang dari 15 menit tanpa ribet edit dan bebas bising.',
      'Jawab singkat (maks 5-7 baris), sopan, praktis, dalam bahasa Indonesia, cocok dibaca di WhatsApp, tanpa em dash.',
      'Jika relevan, sebutkan perintah cepat seperti !daftar, !kategori, !ide, !sampel, !opsi, !teks, !proses, !paket, atau !trial.',
      `Profil usaha aktif: ${profile ? `${profile.nama_kedai} (kategori ${cat.label})` : 'Belum terdaftar'}.`,
      `Sesi konten aktif: ${session ? session.judul_ide : 'Belum ada'}.\nDaftar 4 adegan:\n${shotsSummary}`,
    ].join('\n');

    try {
      const payload = {
        model: config.geminiModel || 'gemini-helium',
        system_instruction: systemInstruction,
        input: userMessage,
      };
      if (previousInteractionId) {
        payload.previous_interaction_id = previousInteractionId;
      }

      const interaction = await ai.interactions.create(payload);
      const reply = sanitizeEmDash(interaction.output_text);
      if (!reply) throw new Error('Respon AI kosong');
      return {
        source: 'gemini',
        interactionId: interaction.id || previousInteractionId || '',
        reply,
      };
    } catch (err) {
      logger.error('[AI] Error chat Gemini:', err.message);
      return {
        source: 'fallback',
        interactionId: previousInteractionId || '',
        reply: 'Maaf, koneksi AI sedang padat. Anda tetap bisa ketik *!ide*, kirim klip video mentah, atau ketik *!proses* untuk membersihkan video sekarang.',
      };
    }
  }

  return {
    isConfigured,
    generateContentIdea,
    generateCaption,
    chatWithAssistant,
  };
}

module.exports = { createAiService };
