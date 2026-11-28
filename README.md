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
## Alur revisi pengajuan

Jika keputusan Kaprodi **Revisi**, tombol **Unggah revisi** muncul di detail pengajuan. PDF perbaikan menjadi
pengajuan ke-2, ke-3, dst. dengan **id pengajuan yang sama**. Versi lama (judul, PDF, skor, keputusan, dan catatan
Kaprodi) disimpan di tabel `versi_pengajuan` dan tampil di kartu **Riwayat pengajuan**, lengkap dengan perbandingan skor.

- Maksimal **3 kali pengajuan** per mahasiswa (bisa diubah di Pengaturan Syarat). Setelah batas tercapai, tombol Unggah revisi hilang.
- Data pengajuan dikunci setelah **Disetujui**.
- Hapus hanya untuk Admin, dan hanya untuk pengajuan yang belum pernah diputuskan (salah input).
- Cek duplikasi tidak membandingkan judul dengan versi lama dari pengajuan yang sama.
- Seed menambahkan contoh **Nadia Putri** dengan 2 pengajuan (ke-1 Revisi, ke-2 menunggu keputusan).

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
