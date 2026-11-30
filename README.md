# SkripsiLens

## Menjalankan setelah menarik perubahan terbaru

Jalankan berurutan setiap kali ada perubahan di `prisma/schema.prisma` (hentikan dulu `npm run dev`):

```bash
npm install
npx prisma migrate deploy   # terapkan migrasi baru ke database
npx prisma generate         # perbarui Prisma Client (mencegah error "Prisma Client usang")
npm run db:seed             # membuat akun awal jika belum ada
npm run dev
```

Akun awal dari seed (ganti password di menu **Akun saya** setelah masuk):

| Peran | Email | Password |
| --- | --- | --- |
| Admin Prodi | `admin@skripsilens.local` | `SkripsiLens2026` |
| Kaprodi | `kaprodi@skripsilens.local` | `SkripsiLens2026` |

Password awal bisa diganti lewat variabel `SEED_PASSWORD` di `.env.local` sebelum menjalankan seed.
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

Fitur keamanan dan fitur standar dijelaskan di [docs/keamanan-dan-fitur-standar.md](docs/keamanan-dan-fitur-standar.md).

---

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
