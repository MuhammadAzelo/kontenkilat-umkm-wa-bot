PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS umkm_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nomor_whatsapp TEXT NOT NULL UNIQUE,
  nama_kedai TEXT NOT NULL,
  kategori_usaha TEXT NOT NULL DEFAULT 'kuliner',
  jenis_usaha TEXT NOT NULL DEFAULT 'Kuliner/Makanan',
  handle_sosmed TEXT NOT NULL DEFAULT '',
  harga_mulai TEXT NOT NULL DEFAULT '',
  lokasi TEXT NOT NULL DEFAULT '',
  aktif_paket_pagi INTEGER NOT NULL DEFAULT 1,
  last_interaction_id TEXT NOT NULL DEFAULT '',
  onboarding_step TEXT NOT NULL DEFAULT 'selesai',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS konten_sesi (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nomor_whatsapp TEXT NOT NULL,
  kategori_usaha TEXT NOT NULL DEFAULT 'kuliner',
  judul_ide TEXT NOT NULL,
  deskripsi_ide TEXT NOT NULL,
  shots_json TEXT NOT NULL,
  overlay_text TEXT NOT NULL,
  caption TEXT NOT NULL,
  opt_noise INTEGER NOT NULL DEFAULT 1,
  opt_autocut INTEGER NOT NULL DEFAULT 1,
  opt_bgm INTEGER NOT NULL DEFAULT 0,
  opt_caption INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'aktif',
  started_at TEXT NOT NULL DEFAULT (datetime('now')),
  completed_at TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_konten_sesi_nomor ON konten_sesi(nomor_whatsapp, id DESC);

CREATE TABLE IF NOT EXISTS video_klip (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sesi_id INTEGER NOT NULL,
  nomor_whatsapp TEXT NOT NULL,
  shot_id INTEGER NOT NULL,
  file_path TEXT NOT NULL,
  original_name TEXT NOT NULL DEFAULT '',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (sesi_id) REFERENCES konten_sesi(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS video_hasil (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sesi_id INTEGER NOT NULL,
  nomor_whatsapp TEXT NOT NULL,
  output_path TEXT NOT NULL,
  public_url TEXT NOT NULL,
  overlay_text TEXT NOT NULL,
  caption TEXT NOT NULL,
  durasi_mentah_dtk REAL NOT NULL DEFAULT 0,
  durasi_akhir_dtk REAL NOT NULL DEFAULT 0,
  waktu_produksi_menit REAL NOT NULL DEFAULT 0,
  options_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (sesi_id) REFERENCES konten_sesi(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS pendaftaran_trial (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nomor_whatsapp TEXT NOT NULL DEFAULT '',
  nama_usaha TEXT NOT NULL,
  kategori_usaha TEXT NOT NULL DEFAULT 'kuliner',
  paket_minat TEXT NOT NULL DEFAULT 'trial_3_hari',
  status TEXT NOT NULL DEFAULT 'terdaftar',
  sumber TEXT NOT NULL DEFAULT 'wa',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS riwayat_pesan (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nomor_whatsapp TEXT NOT NULL,
  arah TEXT NOT NULL,
  isi_pesan TEXT NOT NULL,
  media_url TEXT NOT NULL DEFAULT '',
  media_type TEXT NOT NULL DEFAULT '',
  jenis TEXT NOT NULL DEFAULT 'simulator',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_riwayat_pesan_nomor ON riwayat_pesan(nomor_whatsapp, id ASC);

CREATE TABLE IF NOT EXISTS riwayat_pengiriman (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nomor_whatsapp TEXT NOT NULL,
  tanggal_wib TEXT NOT NULL,
  status TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(nomor_whatsapp, tanggal_wib)
);
