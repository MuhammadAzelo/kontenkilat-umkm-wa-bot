const {
  CATEGORY_TEMPLATES,
  SUBSCRIPTION_PACKAGES,
  ISLAMIC_ETHICS,
  getCategoryMeta,
} = require('../data/presets');

function formatCategoryList() {
  return Object.values(CATEGORY_TEMPLATES)
    .map((c) => `${c.num}. ${c.label}`)
    .join('\n');
}

function formatMenuMessage(profile) {
  const cat = profile ? getCategoryMeta(profile.kategori_usaha) : null;
  const header = profile
    ? `*KontenKilat Bot* (${profile.nama_kedai}, ${cat.label})`
    : '*KontenKilat Bot (Universal Semua Jenis UMKM)*';

  return [
    header,
    'Asisten alur produksi video promosi harian < 15 menit tanpa ribet edit dan bebas bising.',
    '',
    'Perintah utama:',
    '- *!daftar* : atur nama dan kategori usaha Anda',
    '- *!kategori 1-6* : ganti cepat kategori (1 Kuliner, 2 Minuman, 3 Fashion, 4 Jasa, 5 Elektronik, 6 Kustom)',
    '- *!ide* / *!acak* : buat kartu panduan 4 adegan + sudut kamera baru',
    '- *!shotlist* : lihat progres 4 klip adegan sesi ini',
    '- *!selesai 1* (s/d 4) : tandai klip adegan sudah direkam',
    '- *Kirim video langsung* : unggah 1-4 klip mentah (di grup tambahkan keterangan *adegan 1* atau *!klip*)',
    '- *!sampel* : buat klip contoh bising pinggir jalan untuk uji cepat',
    '- *!opsi* : atur AI Noise Reduction, Auto-Cut, Auto-Caption, dan BGM',
    '- *!teks Judul Baru* : ubah teks besar di layar video 9:16',
    '- *!proses* : bersihkan bising, potong jeda, dan kirim video 9:16 siap unggah',
    '- *!caption* : buat ulang caption Reels & TikTok',
    '- *!paket* : lihat harga transparan & Nilai Etika Bisnis Islam',
    '- *!trial* : daftar Uji Coba Gratis 3 Hari langsung via WA',
    '- *!tanya <pertanyaan>* : konsultasi bebas dengan AI (bisa dipakai di grup maupun DM)',
  ].join('\n');
}

function formatWelcomePrompt() {
  return [
    "*Assalamu'alaikum! Selamat datang di KontenKilat UMKM.*",
    'Saya siap membantu semua jenis usaha membuat video promosi harian *< 15 menit* tanpa ribet edit dan bebas bising jalanan.',
    '',
    'Ketik *nama usaha Anda* sekarang (contoh: *Bengkel Maju Jaya* atau *Kopi Senja*), atau balas angka kategori cepat:',
    formatCategoryList(),
  ].join('\n');
}

function formatMorningPackageMessage({ profile, session, clipCount = 0, aiSource = 'fallback' }) {
  const cat = getCategoryMeta(profile.kategori_usaha);
  const shots = JSON.parse(session.shots_json || '[]');
  const doneCount = shots.filter((s) => s.done).length;

  const shotLines = shots.map((shot) => {
    const statusLabel = shot.done ? '[Selesai]' : `[Take ${shot.takes || 0}/2]`;
    const angleText = shot.angle ? ` | Sudut: ${shot.angle}` : '';
    return `${shot.id}. *${shot.title}* (${shot.duration} dtk${angleText}) ${statusLabel}\n   ${shot.instruction}`;
  });

  return [
    `*Kartu Panduan 4 Adegan: ${profile.nama_kedai}*`,
    `Kategori: ${cat.label} | Target cepat: < 15 menit`,
    '',
    `*Konsep:* ${session.judul_ide}`,
    session.deskripsi_ide,
    '',
    '*4 Klip Singkat (3-5 dtk/klip):*',
    ...shotLines,
    '',
    '*Tips Praktis Universal:*',
    '- Atur pencahayaan yang cukup',
    '- Rekam di jeda suara bising',
    '- Maksimal 2x take per adegan agar tidak membuang waktu',
    '',
    `Auto-Caption layar: *${session.overlay_text}*`,
    `Progres: ${doneCount}/4 adegan ditandai | ${clipCount} file klip masuk`,
    `Sumber ide: ${aiSource === 'gemini' ? 'Gemini AI' : 'Bank Ide Universal'}`,
    '',
    'Kirim 1-4 klip video mentah ke chat ini (atau ketik *!sampel* untuk uji cepat), lalu ketik *!proses* agar AI membersihkan suara dan menyusun video 9:16.',
  ].join('\n');
}

function formatOptionsMessage(session) {
  const mark = (v) => (v ? 'AKTIF' : 'MATI');
  return [
    '*Fitur Otomatis AI (Pemroses Video)*',
    `1. noise (AI Noise Reduction, peredam kendaraan & angin): *${mark(session.opt_noise)}*`,
    `2. autocut (Pemotong Jeda Hening Otomatis): *${mark(session.opt_autocut)}*`,
    `3. caption (Auto-Caption Teks Besar di layar HP): *${mark(session.opt_caption)}*`,
    `4. bgm (Musik latar ringan opsional): *${mark(session.opt_bgm)}*`,
    `Teks layar saat ini: *${session.overlay_text}*`,
    '',
    'Ketik *!opsi noise*, *!opsi autocut*, *!opsi caption*, *!opsi bgm*, atau *!teks JUDUL BARU* untuk mengubah.',
  ].join('\n');
}

function formatVideoResultCaption({ profile, session, result, productionMinutes }) {
  const cat = getCategoryMeta(profile.kategori_usaha);
  const activeSteps = [];
  if (result.options.optNoise) activeSteps.push('AI Noise Reduction');
  if (result.options.optAutocut) activeSteps.push('Pemotong Jeda Hening');
  if (result.options.optCaption) activeSteps.push('Auto-Caption Teks Besar');
  if (result.options.optBgm) activeSteps.push('Musik Latar Ringan');

  return [
    `*Video Siap Unggah (HD 9:16): ${profile.nama_kedai}*`,
    `Kategori: ${cat.label}`,
    `Durasi mentah ${result.inputDurationSec} dtk -> hasil bersih ${result.outputDurationSec} dtk.`,
    `Estimasi waktu sesi: ${productionMinutes} menit.`,
    `Fitur aktif: ${activeSteps.join(', ') || 'Format 9:16 standar'}.`,
    '',
    '*Caption siap unggah (Reels & TikTok):*',
    session.caption,
    '',
    'Ingin lanjut rutin tiap pagi jam 08.00 WIB? Ketik *!trial* untuk daftar Uji Coba Gratis 3 Hari atau *!paket* untuk lihat paket transparan.',
  ].join('\n');
}

function formatPackagesAndEthicsMessage() {
  const pkgLines = SUBSCRIPTION_PACKAGES.map(
    (p) => `- *${p.name}* (${p.price} ${p.period}): ${p.summary}`
  );
  const ethicsLines = ISLAMIC_ETHICS.map((e) => `- *${e.title}*: ${e.desc}`);

  return [
    '*Paket Langganan Transparan KontenKilat UMKM*',
    'Cocok untuk kuliner, minuman, fashion, jasa, bengkel, salon, hingga toko ritel.',
    '',
    ...pkgLines,
    '',
    '*Kenapa Beda dari Edit Manual?*',
    '- Tanpa merangkai prompt AI sendiri, panduan 4 adegan dikirim tiap pagi.',
    '- Langsung jalan via WhatsApp tanpa instal aplikasi edit berat.',
    '- Fleksibel untuk 1 orang tim kecil atau pemilik usaha sendiri.',
    '',
    '*Nilai Etika Bisnis Islam:*',
    ...ethicsLines,
    '',
    'Ketik *!trial* sekarang untuk langsung mendaftar Uji Coba Gratis 3 Hari (tanpa biaya di muka).',
  ].join('\n');
}

module.exports = {
  formatCategoryList,
  formatMenuMessage,
  formatWelcomePrompt,
  formatMorningPackageMessage,
  formatOptionsMessage,
  formatVideoResultCaption,
  formatPackagesAndEthicsMessage,
};
