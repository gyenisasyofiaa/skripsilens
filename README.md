# SkripsiLens

Aplikasi analisis kelayakan judul skripsi (Bab 1) untuk Kaprodi Informatika FILKOM UPI YPTK: modul NLP
(kesesuaian judul–isi, cek duplikasi, kemiripan Bab 1) dan penilaian Gemini menghasilkan fakta, lalu sistem pakar
forward chaining menyusun rekomendasi akhir.

## Persiapan pertama

```bash
cp .env.example .env.local   # isi DATABASE_URL dan GEMINI_API_KEY
npm install
npx prisma migrate deploy
npx prisma generate
npm run db:seed             # hanya untuk database kosong
npm run dev
```

## Menjalankan setelah menarik perubahan terbaru

Jalankan berurutan setiap kali ada perubahan di `prisma/schema.prisma` (hentikan dulu `npm run dev`):

```bash
npm install
npx prisma migrate deploy   # terapkan migrasi baru ke database
npx prisma generate         # perbarui Prisma Client (mencegah error "Prisma Client usang")
npm run db:seed             # membuat akun awal jika belum ada
npm run dev
```

Akun awal dari seed, **hanya dibuat pada database kosong** (ganti password di menu **Akun saya** setelah masuk):

| Peran | Email | Password |
| --- | --- | --- |
| Admin Prodi | `admin@skripsilens.local` | `SkripsiLens2026` |
| Kaprodi | `kaprodi@skripsilens.local` | `SkripsiLens2026` |

Password awal bisa diganti lewat variabel `SEED_PASSWORD` di `.env.local` sebelum menjalankan seed. Di produksi
(`NODE_ENV=production`) seed menolak berjalan tanpa `SEED_PASSWORD`.

## Pengajuan, judul, dan revisi

- **Satu pengajuan per mahasiswa** berisi **1–3 judul**. Setiap judul diunggah dengan PDF Bab 1-nya sendiri dan
  dianalisis terpisah. Di Daftar Pengajuan, klik nama mahasiswa untuk melihat card Judul 1, 2, 3, lalu klik card
  untuk membuka hasil analisis judul itu.
- **Keputusan per judul.** Hanya satu judul yang boleh disetujui. Status pengajuan dihitung dari judul-judulnya:
  ada yang disetujui → Disetujui; ada yang direvisi → Revisi; semua ditolak → Ditolak.
- **Pengajuan berikutnya** (status Revisi, atau Ditolak semua): tombol **Unggah pengajuan ke-N** membuat putaran baru berisi 1–3 judul dengan
  **id pengajuan yang sama**. Judul putaran lama tetap bisa dibuka (hanya-baca) di **Riwayat pengajuan**.
- Batas **3 kali pengajuan** dan **3 judul per pengajuan** bisa diubah di Pengaturan Syarat.
- Data dikunci setelah disetujui. Hapus hanya untuk Admin, dan hanya untuk pengajuan yang belum pernah diputuskan.
- Cek duplikasi tidak membandingkan judul dengan judul lain dari pengajuan yang sama (termasuk putaran lama).
- Struktur data: tabel `ajuan` = pengajuan per mahasiswa; tabel `pengajuan` = satu judul beserta analisisnya.
- Seed menambahkan contoh **Nadia Putri**: pengajuan ke-1 (2 judul: Revisi dan Ditolak) dan pengajuan ke-2 (2 judul).
  Contoh **Rafi Pratama**: pengajuan ke-1 berisi 3 judul yang semuanya ditolak, lalu pengajuan ke-2 berisi 3 judul baru
  (2 ditolak, 1 disetujui, sehingga pengajuan terkunci).

## Data akademik sementara (dummy) dari repository prodi

Selama file data akademik asli dari bagian akademik belum ada, checklist syarat bisa diuji dengan data sementara:

```bash
npm run judul:sinkron -- --terapkan          # ambil judul, nama, dan NO BP dari repository prodi
npm run akademik:dari-repository             # tulis data-akademik-sementara.csv (database tidak diubah)
npm run akademik:dari-repository -- --terapkan   # sekaligus tambahkan ke periode aktif
```

- Nama dan NO BP asli dari mahasiswa berstatus **Dalam Proses** (`--semua` untuk semua status).
- SKS total, SKS peminatan, KP, KRS, dan mata kuliah lulus adalah **nilai karangan** mengikuti syarat periode aktif:
  sekitar 80% lolos, sisanya sengaja gagal di satu butir (atur dengan `--gagal 30`). Nilainya sama setiap kali dijalankan.
- `--terapkan` hanya menambah NO BP yang belum ada; data yang sudah ada dan koreksi manual Kaprodi tidak diubah.
  Saat data asli tersedia, impor lewat menu **Data Akademik**: impor di sana mengganti seluruh data periode itu.

## Dokumentasi

- [docs/sistem-pakar.md](docs/sistem-pakar.md): fakta, aturan, dan cara kerja forward chaining
- [docs/syarat-dan-rubrik-prodi.md](docs/syarat-dan-rubrik-prodi.md) dan [docs/kriteria-prodi.md](docs/kriteria-prodi.md): syarat, rubrik, dan kriteria penilaian
- [docs/keamanan-dan-fitur-standar.md](docs/keamanan-dan-fitur-standar.md): fitur keamanan dan fitur standar
- [docs/deploy-vercel.md](docs/deploy-vercel.md): memasang di Vercel (disarankan)
- [docs/deploy-vps.md](docs/deploy-vps.md): memasang di VPS (Nginx, HTTPS, Supabase)
