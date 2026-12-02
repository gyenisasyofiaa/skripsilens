# Deploy SkripsiLens ke Vercel

Panduan untuk Vercel (paket gratis **Hobby**) dengan database **Supabase**.

```
Browser ──HTTPS──> Vercel (fungsi di Singapura, sin1) ──TLS──> Supabase (Singapura)
```

HTTPS, sertifikat, dan build ditangani Vercel. Tidak ada server yang perlu dirawat.

## Perbedaan dengan VPS

| | Vercel | Akibat untuk SkripsiLens |
|---|---|---|
| Disk hanya-baca | PDF asli tidak disimpan | Tidak ada fitur yang hilang: aplikasi hanya memakai teks Bab 1 yang tersimpan di database |
| Request maksimal 4,5 MB | Total PDF per pengajuan dibatasi **4 MB** | Form menolak lebih awal dengan pesan yang jelas. PDF Bab 1 berteks biasanya di bawah 1 MB |
| Fungsi maksimal 300 detik | Penilaian Gemini (sekitar 20–30 detik) berjalan di latar belakang | Aman |

## 0. Sebelum mulai

- [ ] Kode terbaru sudah di branch `main` GitHub.
- [ ] Data sudah ada di Supabase, RLS aktif di semua tabel, dan **Data API dimatikan**
      (Supabase → Project Settings → Data API).
- [ ] Password akun Admin dan Kaprodi bukan password bawaan.

## 1. Siapkan alamat database untuk Vercel

Di Supabase, klik **Connect**, lalu salin alamat **Transaction pooler** (port **6543**). Pooler ini cocok
untuk Vercel karena setiap fungsi membuka koneksi singkat. Tambahkan `?sslmode=require` di akhir:

```
postgresql://postgres.xxxx:PASSWORD@aws-1-ap-southeast-1.pooler.supabase.com:6543/postgres?sslmode=require
```

Disarankan juga mengunduh sertifikat CA Supabase (Database Settings → SSL Configuration →
**Download certificate**) untuk variabel `DATABASE_SSL_CA` di langkah 3. Dengan sertifikat itu,
aplikasi memverifikasi bahwa ia benar-benar terhubung ke server Supabase.

## 2. Impor proyek ke Vercel

1. Buka https://vercel.com, masuk dengan **Continue with GitHub**.
2. **Add New → Project**, pilih repository `skripsilens`, lalu **Import**.
3. Framework terdeteksi otomatis sebagai **Next.js**. Pengaturan build tidak perlu diubah
   (`npm run build` sudah menjalankan `prisma generate`).

## 3. Isi Environment Variables (sebelum klik Deploy)

| Nama | Isi |
|---|---|
| `DATABASE_URL` | Alamat Transaction pooler dari langkah 1 |
| `GEMINI_API_KEY` | Kunci dari https://aistudio.google.com |
| `DATABASE_SSL_CA` | Opsional: isi file sertifikat CA (tempel apa adanya, termasuk baris `BEGIN`/`END`) |
| `GEMINI_MODEL` | Opsional, misalnya `gemini-3.6-flash` |

Jangan mengisi `SEED_PASSWORD`, dan jangan menjalankan seed: data sudah ada di Supabase.

## 4. Deploy

Klik **Deploy** dan tunggu 1–3 menit. Wilayah fungsi sudah diatur ke Singapura (`sin1`) lewat
`vercel.json`, dekat dengan Supabase, sehingga setiap query cepat.

## 5. Uji setelah online

- [ ] Alamat `https://<nama-proyek>.vercel.app` terbuka dan halaman mana pun tanpa login dialihkan ke `/masuk`.
- [ ] Login Kaprodi berhasil, lalu **segera ganti password** di menu Akun saya.
- [ ] Unggah satu pengajuan dengan PDF kecil: analisis selesai dalam sekitar 30 detik.
- [ ] Unggah PDF di atas 4 MB: form menolak dengan pesan batas ukuran.

## Memperbarui aplikasi

Setiap merge ke `main` otomatis di-deploy ulang oleh Vercel. Bila ada migrasi database baru,
jalankan dari laptop **sebelum** merge (pakai alamat Session pooler, port 5432):

```bash
DATABASE_URL="<alamat Session pooler>?sslmode=require" npx prisma migrate deploy
```

Lalu aktifkan RLS untuk tabel baru di Supabase (SQL Editor):
`alter table public."nama_tabel" enable row level security;`

**Jangan** menjalankan `prisma migrate reset` (menghapus semua data).

## Catatan

- Proyek Supabase gratis dijeda otomatis bila 7 hari tidak dipakai. Bila aplikasi gagal terhubung ke
  database, buka dasbor Supabase lalu klik **Restore project**.
- Domain sendiri bisa ditambahkan di Vercel → Project → Settings → Domains.
