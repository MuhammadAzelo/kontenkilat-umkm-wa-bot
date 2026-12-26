# KontenKilat UMKM Universal (Chatbot AI WhatsApp Semua Jenis Usaha)

Transformasi prototipe **KontenKilat UMKM Universal** menjadi chatbot AI WhatsApp interaktif untuk membantu semua jenis usaha (Kuliner/Makanan, Minuman/Kopi, Fashion/Aksesoris/Ritel, Jasa/Bengkel/Salon, Elektronik/Toko, hingga Usaha Kustom) memproduksi video promosi harian kurang dari 15 menit.

## Fitur Utama

1. **6 Kategori Usaha Universal + Sudut Kamera (`angle`)**:
   - Bank ide 2 variasi x 4 adegan singkat (3 sampai 5 detik/klip, maks 2x take) untuk Kuliner, Minuman, Fashion, Jasa/Bengkel/Salon, Elektronik/Toko, dan Usaha Kustom.
   - Tips praktis universal: atur pencahayaan, rekam di jeda suara bising, maksimal 2x take.
2. **Koneksi WhatsApp Langsung (Baileys) untuk Chat Pribadi dan Grup + Cloud API**:
   - Tautkan nomor WhatsApp lewat Scan QR atau Kode Pairing, serta dukungan Meta WhatsApp Cloud API (`/webhook` dengan validasi `X-Hub-Signature-256`).
   - Di grup WhatsApp, bot membalas perintah berawalan `!`, lanjutan langkah `!daftar`/`!trial`, dan video dengan keterangan `adegan 1` atau `!klip` tanpa mengganggu obrolan biasa.
3. **Otak AI Gemini (`@google/genai`, default `gemini-helium`)**:
   - Membuat variasi ide 4 adegan + sudut kamera sesuai nama dan kategori usaha, menulis caption Reels/TikTok, dan menjawab konsultasi bebas dengan memori `previous_interaction_id`.
   - Otomatis memakai bank ide universal lokal bila `GEMINI_API_KEY` belum diisi.
4. **Pemroses Video Nyata dengan FFmpeg (`@ffmpeg-installer/ffmpeg`)**:
   - AI Noise Reduction (pereda bising kendaraan & angin), Pemotong Jeda Hening Otomatis, Auto-Caption Teks Besar di layar HP, dan format vertikal HD 9:16 siap unggah Reels/TikTok.
5. **Paket Langganan Transparan, Uji Coba Gratis 3 Hari, & Nilai Etika Bisnis Islam**:
   - Perintah `!paket` dan `!trial` langsung dari WhatsApp (tersinkron ke tab **Paket & Trial** di panel web) lengkap dengan prinsip Shiddiq, Bebas Gharar, dan Ta'awun.
6. **Jadwal Paket Konten Pagi Otomatis (08.00 WIB)** setiap hari dengan pencegahan pengiriman ganda di SQLite.

## Cara Menjalankan

```bash
cd c:\Users\Lenovo\Downloads\kontenkilat-umkm
npm start
```

Buka `http://localhost:3000` di browser untuk menautkan WhatsApp, menguji seluruh alur di Simulator + Kartu Shot-List 15 menit, dan memantau pendaftar Uji Coba Gratis 3 Hari.

## Perintah WhatsApp

- `!daftar` : atur nama dan kategori usaha
- `!kategori 1-6` (atau `kuliner`, `minuman`, `fashion`, `jasa`, `elektronik`, `kustom`) : ganti kategori cepat
- `!ide` / `!acak` : buat kartu panduan 4 adegan + sudut kamera baru
- `!shotlist` : cek progres 4 klip adegan
- `!selesai 1` (s/d 4) : tandai klip adegan sudah direkam
- **Kirim video mentah** (atau `!sampel`) : simpan klip ke sesi aktif
- `!opsi` (`noise`, `autocut`, `caption`, `bgm`) & `!teks Judul Baru` : atur filter dan teks layar
- `!proses` : bersihkan bising, potong jeda, dan kirim balik video MP4 9:16 + caption
- `!caption` : buat ulang caption Reels & TikTok
- `!paket` : lihat Uji Coba Gratis 3 Hari, Paket Hemat (Rp50rb/mgg), Paket Pro (Rp100rb/mgg), dan Nilai Etika Bisnis Islam
- `!trial` : daftar Uji Coba Gratis 3 Hari atau pilih paket langganan langsung di WhatsApp
- `!tanya <pertanyaan>` : konsultasi bebas ke AI (di grup maupun chat pribadi)
- `!menu` : tampilkan daftar perintah

## Pengujian Otomatis

```bash
npm test
```
