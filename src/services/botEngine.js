const { normalizePhone } = require('../utils/phone');
const { resolveCategoryExact, resolveCategoryKey, getCategoryMeta } = require('../data/presets');
const {
  formatCategoryList,
  formatMenuMessage,
  formatWelcomePrompt,
  formatMorningPackageMessage,
  formatOptionsMessage,
  formatVideoResultCaption,
  formatPackagesAndEthicsMessage,
} = require('./messageFormatter');
const { createSampleNoisyClip, processSessionClips } = require('./videoProcessor');

function createBotEngine({ db, config, aiService, logger = console }) {
  const pendingFlows = new Map();

  function getProfile(phone) {
    return db
      .prepare('SELECT * FROM umkm_profiles WHERE nomor_whatsapp = ?')
      .get(phone);
  }

  function upsertProfile(phone, data) {
    const existing = getProfile(phone);
    const catKey = data.kategori_usaha || existing?.kategori_usaha || 'kuliner';
    const catMeta = getCategoryMeta(catKey);
    const namaKedai = data.nama_kedai || existing?.nama_kedai || 'Usaha Saya';
    const jenisUsaha = data.jenis_usaha || catMeta.label;
    const handle =
      data.handle_sosmed ||
      existing?.handle_sosmed ||
      `@${String(namaKedai).toLowerCase().replace(/[^a-z0-9]+/g, '') || 'usahasaya'}`;

    if (existing) {
      db.prepare(`
        UPDATE umkm_profiles
        SET nama_kedai = ?, kategori_usaha = ?, jenis_usaha = ?, handle_sosmed = ?, updated_at = datetime('now')
        WHERE nomor_whatsapp = ?
      `).run(namaKedai, catKey, jenisUsaha, handle, phone);
    } else {
      db.prepare(`
        INSERT INTO umkm_profiles (nomor_whatsapp, nama_kedai, kategori_usaha, jenis_usaha, handle_sosmed)
        VALUES (?, ?, ?, ?, ?)
      `).run(phone, namaKedai, catKey, jenisUsaha, handle);
    }
    return getProfile(phone);
  }

  function getActiveSession(phone) {
    return db
      .prepare('SELECT * FROM konten_sesi WHERE nomor_whatsapp = ? ORDER BY id DESC LIMIT 1')
      .get(phone);
  }

  function getPreviousTitles(phone) {
    return db
      .prepare('SELECT judul_ide FROM konten_sesi WHERE nomor_whatsapp = ? ORDER BY id DESC LIMIT 8')
      .all(phone)
      .map((row) => row.judul_ide);
  }

  function getSessionClips(sessionId) {
    return db
      .prepare('SELECT * FROM video_klip WHERE sesi_id = ? ORDER BY shot_id ASC, id ASC')
      .all(sessionId);
  }

  async function createNewSession(phone, profile, userTopic = '') {
    const prevTitles = getPreviousTitles(phone);
    const { source, idea } = await aiService.generateContentIdea(profile, prevTitles, userTopic);

    const shots = idea.shots.map((s, idx) => ({
      id: idx + 1,
      title: s.title,
      duration: s.duration,
      angle: s.angle || 'Close-up POV',
      instruction: s.instruction,
      takes: 0,
      done: false,
    }));

    const result = db
      .prepare(`
        INSERT INTO konten_sesi (
          nomor_whatsapp, kategori_usaha, judul_ide, deskripsi_ide, shots_json, overlay_text, caption,
          opt_noise, opt_autocut, opt_bgm, opt_caption, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, 0, 1, 'aktif')
      `)
      .run(
        phone,
        profile.kategori_usaha || 'kuliner',
        idea.title,
        idea.desc,
        JSON.stringify(shots),
        idea.overlayText,
        idea.caption
      );

    const session = db
      .prepare('SELECT * FROM konten_sesi WHERE id = ?')
      .get(Number(result.lastInsertRowid));

    return { session, aiSource: source };
  }

  function parseCommand(rawText) {
    const trimmed = String(rawText || '').trim();
    if (!trimmed) return { cmd: '', arg: '', hasPrefix: false };
    const hasPrefix = trimmed.startsWith('!') || trimmed.startsWith('/');
    const clean = hasPrefix ? trimmed.slice(1).trim() : trimmed;
    const spaceIdx = clean.indexOf(' ');
    const first = (spaceIdx === -1 ? clean : clean.slice(0, spaceIdx)).toLowerCase();
    const arg = spaceIdx === -1 ? '' : clean.slice(spaceIdx + 1).trim();
    return { cmd: first, arg, hasPrefix };
  }

  async function handlePendingFlow(phone, text) {
    const flow = pendingFlows.get(phone);
    if (!flow) return null;

    const trimmed = text.trim();
    const lower = trimmed.toLowerCase();
    if (lower === 'batal' || lower === '!batal') {
      pendingFlows.delete(phone);
      return { command: 'batal', reply: 'Langkah dibatalkan. Ketik *!menu* untuk melihat daftar perintah.' };
    }

    if (flow.type === 'onboarding') {
      if (flow.step === 'name_or_category') {
        const directCat = resolveCategoryExact(trimmed);
        if (directCat) {
          flow.data.kategori_usaha = directCat;
          flow.step = 'business_name_only';
          const catMeta = getCategoryMeta(directCat);
          return {
            command: 'daftar_step_nama',
            reply: `Kategori *${catMeta.label}* dipilih.\nSekarang ketik *nama usaha Anda* (contoh: Kopi Senja, Bengkel Maju Jaya, atau Butik Melati):`,
          };
        }

        // Allow one-line registration like "Bengkel Maju Jaya - Jasa".
        const splitMatch = trimmed.match(/^(.+?)\s*[-,|/]\s*(.+)$/);
        if (splitMatch) {
          const parsedCat = resolveCategoryKey(splitMatch[2]);
          if (parsedCat) {
            const profile = upsertProfile(phone, {
              nama_kedai: splitMatch[1].trim(),
              kategori_usaha: parsedCat,
            });
            pendingFlows.delete(phone);
            const { session, aiSource } = await createNewSession(phone, profile);
            return {
              command: 'daftar_selesai',
              reply:
                `Siap! Profil *${profile.nama_kedai}* (${getCategoryMeta(parsedCat).label}) aktif.\n\n` +
                formatMorningPackageMessage({ profile, session, clipCount: 0, aiSource }),
            };
          }
        }

        flow.data.nama_kedai = trimmed;
        flow.step = 'choose_category';
        return {
          command: 'daftar_step_kategori',
          reply: [
            `Sip, *${flow.data.nama_kedai}* dicatat.`,
            'Sekarang pilih *kategori usaha Anda* (balas angka 1 sampai 6):',
            formatCategoryList(),
          ].join('\n'),
        };
      }

      if (flow.step === 'business_name_only') {
        const profile = upsertProfile(phone, {
          nama_kedai: trimmed,
          kategori_usaha: flow.data.kategori_usaha || 'kuliner',
        });
        pendingFlows.delete(phone);
        const { session, aiSource } = await createNewSession(phone, profile);
        return {
          command: 'daftar_selesai',
          reply:
            `Siap! Profil *${profile.nama_kedai}* (${getCategoryMeta(profile.kategori_usaha).label}) aktif dan terdaftar paket pagi 08.00 WIB.\n\n` +
            formatMorningPackageMessage({ profile, session, clipCount: 0, aiSource }),
        };
      }

      if (flow.step === 'choose_category') {
        const catKey = resolveCategoryKey(trimmed) || 'kustom';
        const profile = upsertProfile(phone, {
          nama_kedai: flow.data.nama_kedai || 'Usaha Saya',
          kategori_usaha: catKey,
        });
        pendingFlows.delete(phone);
        const { session, aiSource } = await createNewSession(phone, profile);
        return {
          command: 'daftar_selesai',
          reply:
            `Siap! Profil *${profile.nama_kedai}* (${getCategoryMeta(catKey).label}) aktif dan terdaftar paket pagi 08.00 WIB.\n\n` +
            formatMorningPackageMessage({ profile, session, clipCount: 0, aiSource }),
        };
      }
    }

    if (flow.type === 'trial_confirm') {
      const choiceMap = {
        '1': 'trial_3_hari',
        trial: 'trial_3_hari',
        gratis: 'trial_3_hari',
        '2': 'paket_hemat',
        hemat: 'paket_hemat',
        '3': 'paket_pro',
        pro: 'paket_pro',
      };
      const chosenKey = choiceMap[lower.replace(/[^a-z0-9]/g, '')];
      if (!chosenKey) {
        return {
          command: 'trial_invalid',
          reply: 'Balas angka *1* (Uji Coba Gratis 3 Hari), *2* (Paket Hemat Rp50rb/mgg), atau *3* (Paket Pro Rp100rb/mgg).',
        };
      }

      const profile = getProfile(phone);
      const namaUsaha = profile?.nama_kedai || `UMKM ${phone.slice(-4)}`;
      const catKey = profile?.kategori_usaha || 'kustom';
      const catLabel = getCategoryMeta(catKey).label;

      db.prepare(`
        INSERT INTO pendaftaran_trial (nomor_whatsapp, nama_usaha, kategori_usaha, paket_minat, status, sumber)
        VALUES (?, ?, ?, ?, 'terdaftar', 'wa')
      `).run(phone, namaUsaha, catKey, chosenKey);

      pendingFlows.delete(phone);
      const labelMap = {
        trial_3_hari: 'Uji Coba Gratis 3 Hari (Rp0)',
        paket_hemat: 'Paket Hemat (Rp50.000/minggu)',
        paket_pro: 'Paket Pro (Rp100.000/minggu)',
      };

      return {
        command: 'trial_selesai',
        reply: [
          "*Alhamdulillah, pendaftaran berhasil dicatat.*",
          `- Usaha: *${namaUsaha}* (${catLabel})`,
          `- Pilihan: *${labelMap[chosenKey]}*`,
          '- Status: Terdaftar (tanpa biaya tersembunyi / bebas gharar).',
          '',
          'Anda langsung bisa pakai bot sekarang: ketik *!ide* untuk panduan 4 adegan atau kirim klip video mentah.',
        ].join('\n'),
      };
    }

    return null;
  }

  async function handleIncomingVideo(phone, profile, media, captionText) {
    let session = getActiveSession(phone);
    if (!session) {
      session = (await createNewSession(phone, profile)).session;
    }

    const shots = JSON.parse(session.shots_json || '[]');
    const explicitShotMatch = String(captionText || '').match(/(?:adegan|shot|klip)\s*([1-4])/i);
    let targetShot = null;

    if (explicitShotMatch) {
      const requestedId = Number(explicitShotMatch[1]);
      targetShot = shots.find((s) => s.id === requestedId);
    }
    if (!targetShot) {
      targetShot = shots.find((s) => !s.done) || shots[shots.length - 1];
    }

    const currentTakes = Number(targetShot.takes || 0);
    let retakeWarning = '';
    if (currentTakes >= 2) {
      retakeWarning =
        '\nCatatan anti-retake: klip ini sudah 2x take. Lanjut ke klip berikutnya agar total produksi tetap di bawah 15 menit.';
    }

    targetShot.takes = currentTakes + 1;
    targetShot.done = true;

    db.prepare('UPDATE konten_sesi SET shots_json = ? WHERE id = ?').run(
      JSON.stringify(shots),
      session.id
    );

    db.prepare(`
      INSERT INTO video_klip (sesi_id, nomor_whatsapp, shot_id, file_path, original_name, size_bytes, is_sample)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      session.id,
      phone,
      targetShot.id,
      media.filePath,
      media.fileName || 'klip_wa.mp4',
      media.sizeBytes || 0,
      media.isSample ? 1 : 0
    );

    const clips = getSessionClips(session.id);
    const doneCount = shots.filter((s) => s.done).length;
    const nextShot = shots.find((s) => !s.done);

    if (doneCount >= 4) {
      return {
        command: 'video_diterima_lengkap',
        reply: [
          `Klip *${targetShot.title}* diterima (${clips.length} file tersimpan, 4/4 klip lengkap).${retakeWarning}`,
          '',
          'Semua adegan sudah lengkap. Ketik *!proses* sekarang untuk menjalankan AI Noise Reduction, Pemotong Jeda Hening, dan Auto-Caption 9:16.',
        ].join('\n'),
      };
    }

    return {
      command: 'video_diterima',
      reply: [
        `Klip *${targetShot.title}* diterima (${doneCount}/4 klip selesai).${retakeWarning}`,
        '',
        `Lanjut *Klip ${nextShot.id}: ${nextShot.title}* (${nextShot.duration} dtk | Sudut: ${nextShot.angle}):`,
        nextShot.instruction,
        '',
        'Kirim video berikutnya, atau ketik *!proses* kapan saja untuk langsung memproses klip yang sudah masuk.',
      ].join('\n'),
    };
  }

  async function handleProcessVideo(phone, profile) {
    let session = getActiveSession(phone);
    if (!session) {
      session = (await createNewSession(phone, profile)).session;
    }

    const clips = getSessionClips(session.id);
    if (clips.length === 0) {
      return {
        command: 'proses_kosong',
        reply: [
          'Belum ada klip video mentah di sesi ini.',
          'Kirim 1 sampai 4 video mentah langsung ke chat ini, atau ketik *!sampel* untuk uji cepat menggunakan klip simulasi bising.',
        ].join('\n'),
      };
    }

    db.prepare("UPDATE konten_sesi SET status = 'memproses' WHERE id = ?").run(session.id);

    const startedMs = Date.parse(`${session.started_at}Z`) || Date.now();
    const elapsedMinutes = Math.max(1, Math.round(((Date.now() - startedMs) / 60000) * 10) / 10);

    try {
      const result = await processSessionClips({
        clipPaths: clips.map((c) => c.file_path),
        outputDir: config.outputsDir,
        overlayText: session.overlay_text,
        shopHandle: profile.handle_sosmed,
        options: {
          optNoise: Boolean(session.opt_noise),
          optAutocut: Boolean(session.opt_autocut),
          optBgm: Boolean(session.opt_bgm),
          optCaption: Boolean(session.opt_caption),
        },
      });

      db.prepare("UPDATE konten_sesi SET status = 'selesai', completed_at = datetime('now') WHERE id = ?").run(
        session.id
      );

      db.prepare(`
        INSERT INTO video_hasil (
          sesi_id, nomor_whatsapp, output_path, public_url, overlay_text, caption,
          durasi_mentah_dtk, durasi_akhir_dtk, waktu_produksi_menit, options_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        session.id,
        phone,
        result.outputPath,
        result.publicUrl,
        session.overlay_text,
        session.caption,
        result.inputDurationSec,
        result.outputDurationSec,
        elapsedMinutes,
        JSON.stringify(result.options)
      );

      const captionReply = formatVideoResultCaption({
        profile,
        session,
        result,
        productionMinutes: elapsedMinutes,
      });

      return {
        command: 'proses_selesai',
        reply: captionReply,
        mediaOut: {
          type: 'video',
          filePath: result.outputPath,
          publicUrl: result.publicUrl,
          caption: captionReply,
          mimeType: 'video/mp4',
        },
      };
    } catch (err) {
      logger.error('[BotEngine] Gagal memproses video:', err.message);
      db.prepare("UPDATE konten_sesi SET status = 'aktif' WHERE id = ?").run(session.id);
      return {
        command: 'proses_gagal',
        reply: `Maaf, gagal memproses video (${err.message}). Coba kirim ulang klip dalam format MP4 standar lalu ketik *!proses* lagi.`,
      };
    }
  }

  async function handleIncomingMessage({ from, text = '', media = null }) {
    const phone = normalizePhone(from);
    if (!phone) {
      return { command: 'invalid', reply: 'Nomor pengirim tidak dikenali.' };
    }

    const cleanText = String(text || '').trim();
    const { cmd, arg, hasPrefix } = parseCommand(cleanText);
    let profile = getProfile(phone);

    if (media && media.filePath) {
      if (!profile) {
        profile = upsertProfile(phone, { nama_kedai: 'Usaha Saya', kategori_usaha: 'kuliner' });
      }
      const savedOutcome = await handleIncomingVideo(phone, profile, media, cleanText);
      if (cmd === 'proses' || cmd === 'edit' || cmd === 'render') {
        return handleProcessVideo(phone, profile);
      }
      return savedOutcome;
    }

    if (cmd === 'paket' || cmd === 'harga' || cmd === 'etika') {
      return { command: 'paket_info', reply: formatPackagesAndEthicsMessage() };
    }

    if (cmd === 'batal' || cmd === 'keluar' || cmd === 'exit') {
      const hadFlow = pendingFlows.delete(phone);
      return {
        command: 'keluar_sesi',
        reply: hadFlow
          ? 'Langkah dibatalkan dan sesi ditutup. Bot tidak akan membalas obrolan biasa. Ketik *!menu* kapan saja jika ingin mulai lagi.'
          : 'Sesi bot selesai. Bot tidak akan membalas obrolan biasa. Ketik *!menu* kapan saja jika ingin mulai lagi.',
      };
    }

    if (cmd === 'menu' || cmd === 'bantuan' || cmd === 'help') {
      return { command: 'menu', reply: formatMenuMessage(profile) };
    }

    if (cmd === 'daftar' || cmd === 'profil') {
      pendingFlows.set(phone, { type: 'onboarding', step: 'name_or_category', data: {} });
      return { command: 'daftar_mulai', reply: formatWelcomePrompt() };
    }

    if (cmd === 'kategori') {
      const catKey = resolveCategoryKey(arg);
      if (!catKey) {
        return {
          command: 'kategori_pilih',
          reply: [
            'Pilih kategori usaha dengan mengetik *!kategori <angka atau nama>*:',
            formatCategoryList(),
            '',
            'Contoh: *!kategori jasa* atau *!kategori 2*',
          ].join('\n'),
        };
      }
      profile = upsertProfile(phone, {
        nama_kedai: profile?.nama_kedai || 'Usaha Saya',
        kategori_usaha: catKey,
      });
      const { session, aiSource } = await createNewSession(phone, profile);
      return {
        command: 'kategori_diubah',
        reply:
          `Kategori usaha disesuaikan ke *${getCategoryMeta(catKey).label}*.\n\n` +
          formatMorningPackageMessage({ profile, session, clipCount: 0, aiSource }),
      };
    }

    const pendingResult = await handlePendingFlow(phone, cleanText);
    if (pendingResult) return pendingResult;

    if (!profile) {
      // Let exact category selection start onboarding with category prefilled.
      const directCat = resolveCategoryExact(cleanText);
      if (directCat && !hasPrefix) {
        pendingFlows.set(phone, {
          type: 'onboarding',
          step: 'business_name_only',
          data: { kategori_usaha: directCat },
        });
        return {
          command: 'daftar_step_nama',
          reply: `Kategori *${getCategoryMeta(directCat).label}* dipilih.\nSekarang ketik *nama usaha Anda* (contoh: Kopi Senja / Bengkel Maju Jaya):`,
        };
      }

      pendingFlows.set(phone, { type: 'onboarding', step: 'name_or_category', data: {} });
      return { command: 'onboarding_prompt', reply: formatWelcomePrompt() };
    }

    if (cmd === 'ide' || cmd === 'acak') {
      const { session, aiSource } = await createNewSession(phone, profile, arg);
      return {
        command: 'ide_baru',
        reply: formatMorningPackageMessage({ profile, session, clipCount: 0, aiSource }),
      };
    }

    if (cmd === 'shotlist' || cmd === 'status' || cmd === 'sesi') {
      const session = getActiveSession(phone);
      if (!session) {
        const created = await createNewSession(phone, profile);
        return {
          command: 'status_baru',
          reply: formatMorningPackageMessage({ profile, session: created.session, clipCount: 0, aiSource: created.aiSource }),
        };
      }
      const clips = getSessionClips(session.id);
      return {
        command: 'status',
        reply: formatMorningPackageMessage({ profile, session, clipCount: clips.length, aiSource: 'fallback' }),
      };
    }

    if (cmd === 'selesai' && /^[1-4]$/.test(arg)) {
      const session = getActiveSession(phone);
      if (!session) {
        return { command: 'selesai_tanpa_sesi', reply: 'Belum ada sesi aktif. Ketik *!ide* untuk memulai.' };
      }
      const shots = JSON.parse(session.shots_json || '[]');
      const shot = shots.find((s) => s.id === Number(arg));
      if (shot) {
        shot.done = true;
        shot.takes = Math.max(1, Number(shot.takes || 0));
        db.prepare('UPDATE konten_sesi SET shots_json = ? WHERE id = ?').run(JSON.stringify(shots), session.id);
      }
      const doneCount = shots.filter((s) => s.done).length;
      return {
        command: 'shot_ditandai',
        reply: `Klip ${arg} ditandai selesai (${doneCount}/4). Kirim file videonya ke chat ini (atau ketik *!sampel*), lalu ketik *!proses* saat siap.`,
      };
    }

    if (cmd === 'sampel' || cmd === 'demo') {
      const sample = await createSampleNoisyClip({
        outputDir: config.uploadsDir,
        shopName: profile.nama_kedai,
      });
      return handleIncomingVideo(phone, profile, { ...sample, isSample: true }, '');
    }

    if (cmd === 'opsi' || cmd === 'pengaturan') {
      let session = getActiveSession(phone);
      if (!session) {
        session = (await createNewSession(phone, profile)).session;
      }

      const toggleKey = arg.toLowerCase();
      const mapCol = {
        noise: 'opt_noise',
        bising: 'opt_noise',
        autocut: 'opt_autocut',
        cut: 'opt_autocut',
        bgm: 'opt_bgm',
        musik: 'opt_bgm',
        caption: 'opt_caption',
        teks: 'opt_caption',
      };

      if (mapCol[toggleKey]) {
        const col = mapCol[toggleKey];
        const nextVal = session[col] ? 0 : 1;
        db.prepare(`UPDATE konten_sesi SET ${col} = ? WHERE id = ?`).run(nextVal, session.id);
        session = db.prepare('SELECT * FROM konten_sesi WHERE id = ?').get(session.id);
      }

      return {
        command: 'opsi',
        reply: formatOptionsMessage(session),
      };
    }

    if (cmd === 'teks' || cmd === 'overlay') {
      if (!arg) {
        return { command: 'teks_kosong', reply: 'Contoh penggunaan: *!teks HALO PELANGGAN KAMI BUKA HARI INI*' };
      }
      let session = getActiveSession(phone);
      if (!session) {
        session = (await createNewSession(phone, profile)).session;
      }
      const cleaned = arg.slice(0, 64);
      db.prepare('UPDATE konten_sesi SET overlay_text = ? WHERE id = ?').run(cleaned, session.id);
      return {
        command: 'teks_diubah',
        reply: `Auto-Caption teks layar diubah menjadi:\n*${cleaned}*\n\nKetik *!proses* untuk merender video dengan teks baru.`,
      };
    }

    if (cmd === 'caption') {
      let session = getActiveSession(phone);
      if (!session) {
        session = (await createNewSession(phone, profile)).session;
      }
      const { caption, source } = await aiService.generateCaption(profile, session, arg);
      db.prepare('UPDATE konten_sesi SET caption = ? WHERE id = ?').run(caption, session.id);
      return {
        command: 'caption_baru',
        reply: `*Caption baru (${source === 'gemini' ? 'Gemini AI' : 'lokal'}):*\n${caption}`,
      };
    }

    if (cmd === 'proses' || cmd === 'edit' || cmd === 'render') {
      return handleProcessVideo(phone, profile);
    }

    if (cmd === 'trial' || cmd === 'langganan') {
      pendingFlows.set(phone, { type: 'trial_confirm', step: 'choose', data: {} });
      return {
        command: 'trial_mulai',
        reply: [
          `*Daftar Uji Coba / Paket (${profile.nama_kedai})*`,
          'Pilih paket yang ingin didaftarkan:',
          '1. *Uji Coba Gratis 3 Hari* (Rp0, tanpa biaya di muka)',
          '2. *Paket Hemat* (Rp50.000/minggu, 1 konten/hari)',
          '3. *Paket Pro* (Rp100.000/minggu, 2 konten/hari + Full AI)',
          '',
          'Balas angka *1*, *2*, atau *3* (ketik *batal* untuk keluar).',
        ].join('\n'),
      };
    }

    if (cmd === 'stop' || cmd === 'berhenti') {
      db.prepare("UPDATE umkm_profiles SET aktif_paket_pagi = 0, updated_at = datetime('now') WHERE nomor_whatsapp = ?").run(phone);
      return {
        command: 'stop_pagi',
        reply: 'Kiriman otomatis panduan pagi (08.00 WIB) dimatikan. Ketik *!mulai* kapan saja untuk mengaktifkan lagi.',
      };
    }

    if (cmd === 'mulai' || cmd === 'aktif') {
      db.prepare("UPDATE umkm_profiles SET aktif_paket_pagi = 1, updated_at = datetime('now') WHERE nomor_whatsapp = ?").run(phone);
      return {
        command: 'aktif_pagi',
        reply: `Panduan konten pagi pukul 08.00 WIB untuk *${profile.nama_kedai}* aktif. Ketik *!ide* jika ingin mulai syuting sekarang.`,
      };
    }

    if (cmd === 'tanya' || cmd === 'ai') {
      if (!arg) {
        return { command: 'tanya_kosong', reply: 'Contoh: *!tanya ide video promosi untuk bengkel motor di hari hujan*' };
      }
      const session = getActiveSession(phone);
      const aiResp = await aiService.chatWithAssistant({
        profile,
        session,
        userMessage: arg,
        previousInteractionId: profile.last_interaction_id,
      });
      if (aiResp.interactionId && aiResp.interactionId !== profile.last_interaction_id) {
        db.prepare('UPDATE umkm_profiles SET last_interaction_id = ? WHERE nomor_whatsapp = ?').run(
          aiResp.interactionId,
          phone
        );
      }
      return { command: 'ai_chat', reply: aiResp.reply };
    }

    if (hasPrefix) {
      return {
        command: 'unknown_cmd',
        reply: `Perintah *!${cmd}* tidak dikenali.\n\n${formatMenuMessage(profile)}`,
      };
    }

    const session = getActiveSession(phone);
    const aiResp = await aiService.chatWithAssistant({
      profile,
      session,
      userMessage: cleanText,
      previousInteractionId: profile.last_interaction_id,
    });

    if (aiResp.interactionId && aiResp.interactionId !== profile.last_interaction_id) {
      db.prepare('UPDATE umkm_profiles SET last_interaction_id = ? WHERE nomor_whatsapp = ?').run(
        aiResp.interactionId,
        phone
      );
    }

    return {
      command: 'ai_chat',
      reply: aiResp.reply,
    };
  }

  return {
    handleIncomingMessage,
    createNewSession,
    getProfile,
    upsertProfile,
    getActiveSession,
    hasPendingFlow: (phone) => pendingFlows.has(normalizePhone(phone)),
  };
}

module.exports = { createBotEngine };
