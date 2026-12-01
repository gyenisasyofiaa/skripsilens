# Syarat & Rubrik Prodi (prototipe)

## Menjalankan

```bash
npm install
npx prisma migrate dev      # menerapkan migrasi syarat_dan_rubrik_prodi
npx prisma generate
npm run db:seed             # membuat periode contoh 2026/2027 Ganjil jika belum ada
npm run dev
```

Tanpa `GEMINI_API_KEY` di `.env.local`, penilaian berjalan dalam **mode demo**
(`modelVersi = demo-heuristik`): skor dihitung dari kemunculan kata kunci judul di tiap subbab.
Isi kunci API untuk penilaian sungguhan dengan Google Gemini. Kunci dibuat gratis di
[Google AI Studio](https://aistudio.google.com/apikey). Model bawaan `gemini-3.8-flash`; ganti lewat
`GEMINI_MODEL` bila perlu.

```
GEMINI_API_KEY=isi-kunci-dari-ai-studio
# GEMINI_MODEL=gemini-3.5-flash-lite
```

## Alur

1. **Pengaturan Syarat** (`/pengaturan`): Kaprodi membuat periode (tahun ajaran + semester), mengisi
   minimal SKS total, minimal SKS peminatan, wajib KP, wajib KRS, daftar mata kuliah wajib lulus, dan
   daftar peminatan beserta kata kunci metodenya. Tidak ada angka syarat yang di-hardcode; angka seed
   (130 SKS, 15 SKS peminatan) hanya contoh dan harus disesuaikan dengan pedoman resmi.
2. **Data Akademik** (`/data-akademik`): impor CSV data mahasiswa per periode (templat di `public/templat/`).
   **Judul Terdahulu** (`/judul-terdahulu`, menu Referensi): daftar judul repository untuk cek duplikasi.
   Bisa dicari, disaring per peminatan, ditambah satu per satu, diimpor dari CSV, dan dihapus per judul.
   Excel: *Save As → CSV*. Pemisah koma atau titik koma sama-sama didukung.
3. **Detail pengajuan**: kartu *Syarat akademik* terisi otomatis dari data impor berdasarkan NIM/Nomor BP.
   Setiap butir bisa dikoreksi manual (Ikuti data / Terpenuhi / Belum). Keputusan **DISETUJUI** ditolak
   selama ada butir yang belum terpenuhi.
4. **Rubrik prodi** (tanpa AI, transparan):
   - Formula judul: metode + tujuan + objek/studi kasus + sumber data.
   - Peminatan: dari kata kunci yang diatur di Pengaturan (judul bobot 3, Latar Belakang bobot 1).
   - Duplikasi: dibandingkan dengan judul terdahulu (impor CSV) dan pengajuan lain. Metode & objek
     identik, atau kemiripan kata ≥ 80%, ditandai identik.
   - Rekomendasi dipisah menjadi tiga penilaian yang masing-masing punya alasan sendiri
     (`src/lib/rekomendasi-akhir.ts`):
     - **Sinkron judul–isi** (skor Bab 1, kolom `rekomendasi`): Sinkron / Kurang sinkron / Tidak sinkron.
     - **Formula judul** belum lengkap → alasan "Formula judul belum lengkap".
     - **Duplikasi** identik → alasan "Judul sudah pernah diteliti".
   - **Rekomendasi akhir**: DITOLAK jika duplikat, isi tidak sinkron (< 50), atau Latar Belakang tidak ada;
     PERLU REVISI jika isi kurang sinkron atau formula belum lengkap; selain itu DITERIMA. Judul duplikat
     dengan isi sinkron tampil "Sinkron (99/100)" + DITOLAK karena duplikasi, bukan "tidak sinkron".
5. **Sinkron judul–isi per subbab** mengikuti susunan Bab 1 resmi: 1.1 Latar Belakang Masalah,
   1.2 Perumusan Masalah, 1.3 Hipotesis, 1.4 Batasan Masalah, 1.5 Tujuan, 1.6 Manfaat. Kriteria baru:
   Judul–hipotesis, Judul–batasan, Tujuan–manfaat. Subbab yang tidak ada bobotnya dibagi ke kriteria lain.

## Batasan prototipe

- Deteksi formula judul memakai pola kata (misal "pada/di …" untuk objek, "berdasarkan/data …" untuk
  sumber data), jadi bisa meleset untuk judul dengan susunan tidak biasa.
- Belum ada login; semua halaman dianggap diakses Kaprodi.
- Impor Excel (.xlsx) langsung belum didukung, gunakan CSV.
