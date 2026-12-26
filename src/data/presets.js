const CATEGORY_TEMPLATES = {
  kuliner: {
    key: 'kuliner',
    num: '1',
    label: 'Kuliner / Makanan',
    hashtags: '#kulinerlokal #umkmkuliner #fypkuliner',
    variations: [
      {
        title: 'Hook Proses Masak dan Menu Andalan Siap Saji',
        desc: 'Sorot momen paling menggugah selera tanpa dialog panjang. Fokus pada uap, tekstur, dan topping.',
        shots: [
          { id: 1, title: 'Hook Proses Masak', duration: 3, angle: 'Close-up POV', instruction: 'Rekam momen paling menggugah selera (asap, kuah mendidih, atau gorengan krispi).' },
          { id: 2, title: 'Tuang Saus / Topping', duration: 4, angle: 'Dekat Kamera', instruction: 'Tambahkan bumbu, saus, atau topping melimpah secara perlahan.' },
          { id: 3, title: 'Suasana Tempat Buka', duration: 3, angle: 'Sudut Tenang', instruction: 'Tunjukkan etalase atau dapur rapi agar pelanggan tahu hari ini buka.' },
          { id: 4, title: 'Menu Andalan Siap Saji', duration: 5, angle: 'Tangan / Produk', instruction: 'Angkat satu porsi terbaik ke kamera. Tanpa dialog panjang!' },
        ],
      },
      {
        title: 'Bongkar Bahan Segar dan ASMR Kemas Pesanan',
        desc: 'Perlihatkan kesegaran bahan pagi ini dan kerenyahan produk saat dikemas untuk pembeli.',
        shots: [
          { id: 1, title: 'Bongkar Bahan Segar', duration: 3, angle: 'Top-Down', instruction: 'Tunjukkan bahan-bahan segar yang baru disiapkan pagi ini.' },
          { id: 2, title: 'ASMR Potong / Kemas', duration: 4, angle: 'Close-up', instruction: 'Rekam bunyi renyah atau proses memasukkan makanan ke kemasan.' },
          { id: 3, title: 'Antrean / Pesanan Masuk', duration: 3, angle: 'Sudut Samping', instruction: 'Perlihatkan pesanan yang sedang dibungkus untuk pembeli.' },
          { id: 4, title: 'Ajakan Pesan Cepat', duration: 5, angle: 'Produk Utama', instruction: 'Sorot menu favorit dengan senyum atau lambaian tangan singkat.' },
        ],
      },
    ],
  },
  minuman: {
    key: 'minuman',
    num: '2',
    label: 'Minuman / Kopi',
    hashtags: '#minumansegar #kopilokal #umkmminuman',
    variations: [
      {
        title: 'Es Batu, Tuang Awal, dan Efek Creamy',
        desc: 'Tampilkan kesegaran es dan momen perpaduan warna minuman dari sudut dekat.',
        shots: [
          { id: 1, title: 'Es Batu dan Tuang Awal', duration: 3, angle: 'Close-up POV', instruction: 'Masukkan es batu ke gelas lalu tuang kopi, teh, atau sirup perlahan.' },
          { id: 2, title: 'Aduk dan Efek Creamy', duration: 4, angle: 'Dekat Kamera', instruction: 'Rekam momen susu atau topping menyatu dengan warna cantik.' },
          { id: 3, title: 'Meja Bar / Booth Buka', duration: 3, angle: 'Sudut Tenang', instruction: 'Tunjukkan area racik bersih dan terang sebagai tanda sudah buka.' },
          { id: 4, title: 'Cup dan Logo Usaha', duration: 5, angle: 'Produk Utama', instruction: 'Pegang cup minuman di area terang, siap diberi teks promo.' },
        ],
      },
      {
        title: 'Detail Topping, Sealing, dan Varian Terlaris',
        desc: 'Cocok untuk menonjolkan pilihan rasa terlaris yang siap dibawa pulang atau dipesan antar.',
        shots: [
          { id: 1, title: 'Detail Topping / Foam', duration: 3, angle: 'Macro Close-up', instruction: 'Sorot busa susu, boba, atau potongan buah segar di atas minuman.' },
          { id: 2, title: 'Sealing / Tutup Gelas', duration: 4, angle: 'Samping', instruction: 'Rekam momen menutup cup agar siap dibawa pulang.' },
          { id: 3, title: 'Varian Rasa Berjejer', duration: 3, angle: 'Panning Pelan', instruction: 'Geser kamera perlahan melewati 3 varian minuman terlaris.' },
          { id: 4, title: 'Siap Antar Hari Ini', duration: 5, angle: 'Depan Kamera', instruction: 'Angkat gelas paling segar ke arah kamera selama 5 detik.' },
        ],
      },
    ],
  },
  fashion: {
    key: 'fashion',
    num: '3',
    label: 'Fashion / Aksesoris / Ritel',
    hashtags: '#fashionlokal #umkmfashion #ootdharian',
    variations: [
      {
        title: 'Detail Bahan, Pilihan Warna, dan Stok Siap Kirim',
        desc: 'Bantu pembeli yakin dengan tekstur kain dan ketersediaan stok hari ini.',
        shots: [
          { id: 1, title: 'Detail Bahan / Tekstur', duration: 3, angle: 'Close-up Tangan', instruction: 'Sentuh atau dekatkan kain/aksesoris ke kamera untuk tunjukkan kualitas.' },
          { id: 2, title: 'Pilihan Warna Lengkap', duration: 4, angle: 'Panning Pelan', instruction: 'Geser kamera melewati warna atau model yang ready stok.' },
          { id: 3, title: 'Tampilan Saat Dipakai', duration: 4, angle: 'Mirror / Stand', instruction: 'Perlihatkan jatuhnya bahan atau ukuran asli produk secara singkat.' },
          { id: 4, title: 'Stok Siap Kirim', duration: 4, angle: 'Etalase / Meja', instruction: 'Tunjukkan paket rapi siap kirim atau rak toko yang penuh.' },
        ],
      },
      {
        title: 'Unbox Kemasan, Mix and Match, dan Detail Jahitan',
        desc: 'Tampilkan kerapian produk baru tanpa harus bicara panjang di depan kamera.',
        shots: [
          { id: 1, title: 'Buka Kemasan / Unbox', duration: 3, angle: 'POV Tangan', instruction: 'Rekam momen mengeluarkan produk baru dari plastik atau kotak.' },
          { id: 2, title: 'Mix and Match Cepat', duration: 4, angle: 'Tengah', instruction: 'Sandingkan dua produk yang cocok dipakai bersamaan.' },
          { id: 3, title: 'Cek Jahitan / Detail', duration: 3, angle: 'Close-up', instruction: 'Sorot kerapian jahitan, kancing, atau kilau aksesoris.' },
          { id: 4, title: 'Info Ukuran / Order', duration: 5, angle: 'Full Produk', instruction: 'Tahan kamera di produk utama agar mudah diberi auto-caption harga.' },
        ],
      },
    ],
  },
  jasa: {
    key: 'jasa',
    num: '4',
    label: 'Jasa / Bengkel / Salon / Layanan',
    hashtags: '#jasalokal #umkmjasa #layananterpercaya',
    variations: [
      {
        title: 'Transformasi Before-After Pengerjaan Layanan',
        desc: 'Bukti visual sebelum dan sesudah dikerjakan paling cepat membangun kepercayaan calon pelanggan.',
        shots: [
          { id: 1, title: 'Kondisi Awal (Before)', duration: 3, angle: 'Dekat Objek', instruction: 'Rekam kondisi awal sebelum dikerjakan (servis, cuci, atau perawatan).' },
          { id: 2, title: 'Aksi Pengerjaan', duration: 4, angle: 'Sudut Samping', instruction: 'Tunjukkan tangan atau teknisi sedang bekerja rapi dan teliti.' },
          { id: 3, title: 'Hasil Akhir (After)', duration: 4, angle: 'Close-up Terang', instruction: 'Sorot hasil yang sudah bersih, rapi, atau berfungsi normal.' },
          { id: 4, title: 'Layanan Siap Terima', duration: 4, angle: 'Area Kerja', instruction: 'Tunjukkan ruang kerja rapi agar calon pelanggan percaya dan yakin.' },
        ],
      },
      {
        title: 'Peralatan Lengkap, Pengecekan Teliti, dan Siap Booking',
        desc: 'Perlihatkan kesiapan alat dan ketelitian tim untuk mengajak booking langsung via WhatsApp.',
        shots: [
          { id: 1, title: 'Peralatan Lengkap', duration: 3, angle: 'Panning Pelan', instruction: 'Perlihatkan alat kerja yang bersih dan siap digunakan hari ini.' },
          { id: 2, title: 'Proses Pengecekan', duration: 4, angle: 'POV Teknisi', instruction: 'Rekam momen mengecek detail agar terlihat profesional.' },
          { id: 3, title: 'Detail Hasil Maksimal', duration: 3, angle: 'Close-up', instruction: 'Perlihatkan bagian paling rapi atau kinclong dari hasil jasa.' },
          { id: 4, title: 'Siap Booking via WA', duration: 5, angle: 'Depan Usaha', instruction: 'Arahkan kamera ke papan nama atau area tunggu untuk ajakan order.' },
        ],
      },
    ],
  },
  elektronik: {
    key: 'elektronik',
    num: '5',
    label: 'Elektronik / Toko Serba Ada',
    hashtags: '#tokoelektronik #umkmritel #rekomendasiproduk',
    variations: [
      {
        title: 'Display Produk Unggulan dan Demo Fungsi Singkat',
        desc: 'Tunjukkan produk menyala dan kelengkapan kotaknya agar pembeli langsung yakin.',
        shots: [
          { id: 1, title: 'Display Produk Unggulan', duration: 3, angle: 'Panning Pelan', instruction: 'Sorot rak atau etalase produk paling banyak dicari hari ini.' },
          { id: 2, title: 'Demo Fungsi Singkat', duration: 4, angle: 'Close-up Tangan', instruction: 'Nyalakan, tekan tombol, atau tunjukkan fitur utama produk.' },
          { id: 3, title: 'Cek Kelengkapan / Box', duration: 3, angle: 'Atas Meja', instruction: 'Tunjukkan isi kotak, garansi, atau aksesoris yang didapat.' },
          { id: 4, title: 'Toko Buka dan Ready', duration: 5, angle: 'Depan Etalase', instruction: 'Rekam suasana toko terang dan siap melayani pembeli.' },
        ],
      },
      {
        title: 'Perbandingan Cepat Dua Tipe dan Tes Kualitas',
        desc: 'Bantu pembeli membandingkan pilihan produk unggulan di toko Anda dalam 15 detik.',
        shots: [
          { id: 1, title: 'Perbandingan Cepat', duration: 3, angle: 'Dua Produk', instruction: 'Letakkan dua tipe produk berdampingan di atas meja.' },
          { id: 2, title: 'Detail Fisik dan Warna', duration: 4, angle: 'Close-up', instruction: 'Putar perlahan produk untuk menampilkan sisi desainnya.' },
          { id: 3, title: 'Tes Nyala / Kualitas', duration: 4, angle: 'POV Pembeli', instruction: 'Perlihatkan layar terang, suara jernih, atau respons cepat.' },
          { id: 4, title: 'Siap Bungkus / Antar', duration: 4, angle: 'Kasir / Meja', instruction: 'Tunjukkan produk rapi di meja siap dibawa pulang pembeli.' },
        ],
      },
    ],
  },
  kustom: {
    key: 'kustom',
    num: '6',
    label: 'Usaha Kustom Lainnya',
    hashtags: '#umkmindonesia #usahalokal #promosiharian',
    variations: [
      {
        title: 'Hook Visual Utama dan Ajakan Order Singkat',
        desc: 'Format fleksibel untuk produk maupun jasa apapun tanpa perlu dialog panjang.',
        shots: [
          { id: 1, title: 'Hook Visual Utama', duration: 3, angle: 'Close-up', instruction: 'Tunjukkan momen paling menarik dari produk atau jasa Anda.' },
          { id: 2, title: 'Proses / Keunggulan', duration: 4, angle: 'POV Tangan', instruction: 'Rekam proses kerja atau detail kualitas yang jadi andalan.' },
          { id: 3, title: 'Bukti Buka / Stok', duration: 3, angle: 'Area Usaha', instruction: 'Perlihatkan tempat usaha atau stok siap dipesan hari ini.' },
          { id: 4, title: 'Ajakan Order Singkat', duration: 5, angle: 'Produk / Logo', instruction: 'Tahan kamera di produk utama untuk penutup dan teks auto-caption.' },
        ],
      },
      {
        title: 'Aktivitas Buka Pagi dan Persiapan Pesanan',
        desc: 'Tunjukkan kesibukan pagi hari agar pelanggan tahu usaha Anda aktif dan siap dihubungi.',
        shots: [
          { id: 1, title: 'Bongkar Aktivitas Pagi', duration: 3, angle: 'Sudut Lebar', instruction: 'Tunjukkan persiapan singkat saat baru membuka usaha.' },
          { id: 2, title: 'Detail Terbaik', duration: 4, angle: 'Close-up', instruction: 'Fokus pada 1 keunggulan yang paling sering ditanya pelanggan.' },
          { id: 3, title: 'Persiapan Paket / Order', duration: 3, angle: 'Meja Kerja', instruction: 'Rekam momen merapikan pesanan atau melayani pembeli.' },
          { id: 4, title: 'Siap Dihubungi di WA', duration: 5, angle: 'Produk Utama', instruction: 'Tutup dengan visual jelas produk atau jasa Anda selama 5 detik.' },
        ],
      },
    ],
  },
};

const CATEGORY_ALIASES = {
  '1': 'kuliner',
  kuliner: 'kuliner',
  makanan: 'kuliner',
  makan: 'kuliner',
  '2': 'minuman',
  minuman: 'minuman',
  kopi: 'minuman',
  teh: 'minuman',
  '3': 'fashion',
  fashion: 'fashion',
  aksesoris: 'fashion',
  baju: 'fashion',
  ritel: 'fashion',
  '4': 'jasa',
  jasa: 'jasa',
  bengkel: 'jasa',
  salon: 'jasa',
  servis: 'jasa',
  layanan: 'jasa',
  '5': 'elektronik',
  elektronik: 'elektronik',
  toko: 'elektronik',
  hp: 'elektronik',
  '6': 'kustom',
  kustom: 'kustom',
  custom: 'kustom',
  lainnya: 'kustom',
};

const SUBSCRIPTION_PACKAGES = [
  {
    key: 'trial_3_hari',
    name: 'Uji Coba Gratis 3 Hari',
    price: 'Rp0',
    period: '3 hari',
    summary: 'Cocok untuk semua jenis usaha. Tanpa biaya di muka.',
  },
  {
    key: 'paket_hemat',
    name: 'Paket Hemat',
    price: 'Rp50.000',
    period: '/ minggu',
    summary: '1 konten/hari, Shot-List harian & AI Noise Reduction.',
  },
  {
    key: 'paket_pro',
    name: 'Paket Pro',
    price: 'Rp100.000',
    period: '/ minggu',
    summary: '2 konten/hari, Full AI Noise Reduction, Auto-Cut & Auto-Caption.',
  },
];

const ISLAMIC_ETHICS = [
  {
    title: 'Shiddiq (Jujur & Transparan)',
    desc: 'Harga, jumlah konten, dan estimasi waktu pengerjaan dijelaskan terbuka sejak awal.',
  },
  {
    title: 'Bebas Gharar (Tanpa Biaya Tersembunyi)',
    desc: 'Tidak ada potongan mendadak atau biaya tambahan di luar paket yang disepakati.',
  },
  {
    title: "Ta'awun (Saling Membantu Usaha Kecil)",
    desc: 'Meringankan beban kerja UMKM agar dapat berpromosi secara konsisten dan halal.',
  },
];

function resolveCategoryExact(input) {
  const clean = String(input || '').trim().toLowerCase();
  if (!clean) return null;
  return CATEGORY_ALIASES[clean] || null;
}

function resolveCategoryKey(input) {
  const exact = resolveCategoryExact(input);
  if (exact) return exact;
  const clean = String(input || '').trim().toLowerCase();
  for (const [alias, key] of Object.entries(CATEGORY_ALIASES)) {
    if (alias.length > 1 && clean.includes(alias)) return key;
  }
  return null;
}

function getCategoryMeta(key) {
  return CATEGORY_TEMPLATES[key] || CATEGORY_TEMPLATES.kustom;
}

function getFallbackIdea(profile, previousTitles = []) {
  const cat = getCategoryMeta(profile.kategori_usaha);
  const businessName = profile.nama_kedai || 'Usaha Saya';
  const unused = cat.variations.find((v) => !previousTitles.includes(v.title));
  const chosen = unused || cat.variations[previousTitles.length % cat.variations.length];

  return {
    title: chosen.title,
    desc: chosen.desc,
    overlayText: `HALO PELANGGAN ${businessName.toUpperCase()}! KAMI SIAP MELAYANI`,
    caption: `Halo pelanggan ${businessName}! Hari ini kami buka dan siap melayani kebutuhan ${cat.label.toLowerCase()} Anda. Yuk mampir atau hubungi kami via WhatsApp sekarang! ${cat.hashtags}`,
    shots: chosen.shots.map((s) => ({ ...s })),
  };
}

module.exports = {
  CATEGORY_TEMPLATES,
  SUBSCRIPTION_PACKAGES,
  ISLAMIC_ETHICS,
  resolveCategoryExact,
  resolveCategoryKey,
  getCategoryMeta,
  getFallbackIdea,
};
