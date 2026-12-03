# Keamanan dan Fitur Standar SkripsiLens

Dokumen ini merangkum fitur standar aplikasi web yang diterapkan di SkripsiLens beserta letak kodenya, untuk dirujuk di laporan skripsi (Bab Implementasi).

## 1. Autentikasi

| Fitur | Cara kerja | File |
| --- | --- | --- |
| Login | **NextAuth (Auth.js v5)** dengan *Credentials provider*: email + password. Password dicocokkan dengan hash **scrypt** (bawaan Node.js) memakai `timingSafeEqual`. | `src/auth.ts`, `src/app/(auth)/actions.ts`, `src/server/auth/password.ts` |
| Sesi | Strategi **JWT** NextAuth: data sesi disimpan di cookie `httpOnly`, `sameSite=lax`, `secure` (saat produksi), dienkripsi (JWE) dengan `AUTH_SECRET`. Berlaku paling lama 12 jam sejak login. Fungsi `wajibMasuk`, `wajibIzin`, dan `periksaIzin` membungkus `auth()` NextAuth. | `src/auth.ts`, `src/server/auth/sesi.ts` |
| Mitigasi kelemahan JWT | JWT biasanya tetap sah sampai kedaluwarsa walau akun berubah. Di callback `jwt`, setiap kali sesi dibaca akun dicek ulang di database: token ditolak bila akun dihapus/nonaktif atau `versiSesi` di token berbeda dengan database (naik setiap password diganti atau di-reset). Data dari klien (*update session*) diabaikan. | `callbacks.jwt` di `src/auth.ts` |
| Logout | `signOut()` NextAuth menghapus cookie sesi. | `keluar()` di `src/app/(auth)/actions.ts` |
| Register | Sistem internal prodi, jadi **tidak ada pendaftaran publik**. Hanya ada satu akun, Ketua Program Studi, dibuat oleh `npm run db:seed`. Nama, email, dan password diubah sendiri di menu *Akun Saya* (wajib memasukkan password saat ini). | `src/app/(dashboard)/akun/` |
| Lupa password | Token sekali pakai (hash SHA-256 di DB), berlaku 30 menit. Setelah reset, `versiSesi` naik sehingga semua sesi lama berakhir. Pesan yang sama untuk email terdaftar/tidak agar daftar email tidak bocor. Karena belum ada SMTP, tautan dicetak di terminal `npm run dev`. | `src/server/auth/email.ts` |
| Ganti password | Wajib memasukkan password lama; `versiSesi` dinaikkan sehingga sesi di perangkat lain berakhir, lalu perangkat ini dibuatkan sesi baru. | `src/app/(dashboard)/akun/` |
| Penguncian akun | 5 kali salah password berturut-turut → akun terkunci 15 menit (mencegah brute force). | `authorize()` di `src/auth.ts` |

## 2. Otorisasi

SkripsiLens hanya dipakai satu peran, Ketua Program Studi, yang memiliki semua izin di `src/lib/izin.ts`:
membuat, mengubah, dan menghapus pengajuan (hapus hanya bila belum ada keputusan), menetapkan keputusan,
mengoreksi syarat, mengatur syarat per periode, mengelola data akademik, judul terdahulu, dan basis aturan.
Tabel izin tetap dipakai agar setiap aksi di server memeriksa sesi.

Pemeriksaan dilakukan berlapis (pola *Data Access Layer* dari dokumentasi Next.js):

1. `src/proxy.ts` — pemeriksaan awal: tanpa cookie sesi NextAuth langsung diarahkan ke `/masuk` (API mendapat 401).
2. Setiap halaman memanggil `wajibMasuk()` / `wajibIzin()`.
3. Setiap Server Action dan Route Handler memanggil `periksaIzin()` sendiri, karena aksi bisa dipanggil langsung tanpa membuka halamannya.

## 3. Keamanan dasar

| Ancaman | Penanganan |
| --- | --- |
| **SQL Injection** | Semua query lewat Prisma, yang mengirim nilai sebagai parameter terpisah (*parameterized query*). Tidak ada SQL yang dirangkai dari teks input. |
| **XSS** | React meng-*escape* semua teks yang ditampilkan. Kode tidak memakai `dangerouslySetInnerHTML`. Cookie sesi `httpOnly` sehingga tidak bisa dicuri lewat JavaScript. |
| **CSRF** | Server Actions Next.js hanya menerima `POST` dan membandingkan header `Origin` dengan `Host`; cookie sesi `sameSite=lax`. Endpoint bawaan NextAuth di `/api/auth/*` memakai token CSRF miliknya sendiri. Jadi tidak perlu token CSRF manual. |
| **Validasi input** | Skema **zod** di `src/lib/validasi.ts` dipakai ulang di server untuk semua form, karena validasi di browser bisa dilewati. File PDF dicek tanda `%PDF-` dan ukurannya. |
| **CSV/Formula injection** | Saat ekspor, sel yang diawali `= + - @` diberi awalan `'` agar tidak dijalankan Excel sebagai rumus (`src/server/ekspor.ts`). |
| **Clickjacking, MIME sniffing** | Header `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy` di `next.config.ts`. |
| **HTTPS (SSL)** | Diatur saat deployment (Nginx + Let's Encrypt, lihat [deploy-vps.md](deploy-vps.md)). Header `Content-Security-Policy` membatasi sumber skrip, gaya, dan gambar ke situs sendiri. Saat produksi, header `Strict-Transport-Security` (HSTS) aktif dan cookie sesi memakai `secure`. |
| **Open redirect** | Parameter `?lanjut=` setelah login hanya menerima alamat internal (`tujuanAman()`). |

## 4. Pengelolaan data dan UX

- **Pencarian, filter, urutan, halaman**: semua daftar (Daftar Pengajuan, Data Akademik, Judul Terdahulu, Kelola Pengguna) diproses di server dan disimpan di URL (`?cari=&status=&urut=&halaman=&per=`), sehingga hasil bisa dibagikan/di-*bookmark*. Komponen: `src/components/daftar/`.
- **CRUD**: tambah, lihat, ubah (dialog), hapus (dengan konfirmasi) untuk pengajuan, judul terdahulu, data akademik, periode syarat, dan pengguna. Judul pengajuan sengaja tidak bisa diubah karena skor dihitung dari judul itu.
- **Ekspor**: Excel (.xlsx) dan CSV mengikuti filter yang aktif (`/api/ekspor/[jenis]`). Laporan hasil penilaian per pengajuan bisa dicetak atau disimpan sebagai PDF (`/analisis/[id]/cetak`). **Impor** CSV untuk data akademik dan judul terdahulu.
- **Sinkron repository prodi**: kartu "Sinkronkan dari repository" di Referensi › Judul Terdahulu (dan `npm run judul:sinkron [-- --terapkan]`) mengambil semua judul langsung dari Repository Skripsi IF UPI YPTK (`REPOSITORY_PRODI_URL`, bawaan `https://www.repository.if-upiyptk.info/`). Pratinjau dulu, lalu simpan: judul baru ditambahkan, peminatan/status/nama/NO BP/tahun judul lama diperbarui, tidak ada yang dihapus. Parser: `src/lib/repository-prodi.ts` (tabel HTML, atau ajax DataTables bila ada).
- **Bab 1 skripsi terdahulu**: di Referensi › Judul Terdahulu, setiap judul bisa dilengkapi PDF Bab 1 (tombol per baris) atau banyak PDF sekaligus (dicocokkan dari NO BP/nama di nama berkas, atau judul di halaman awal PDF; `/api/judul-terdahulu/bab1`). Hanya teksnya yang disimpan. Detail analisis dan laporan cetak menampilkan **Kemiripan isi Bab 1** (`src/lib/kemiripan-isi.ts`): kemiripan topik (cosine TF-IDF) dan kalimat sama (rangkaian 8 kata identik) terhadap Bab 1 terdahulu dan pengajuan lain. Hasilnya informasi untuk Kaprodi dan belum menjadi fakta sistem pakar.
- **Umpan balik**: toast hijau/merah setelah aksi (`src/components/ui/Toast.tsx`), pesan galat merah di bawah kolom yang salah.
- **Loading**: skeleton abu-abu (`loading.tsx` dan fallback `Suspense`), spinner di tombol saat memproses.
- **Empty state**: `src/components/ui/KeadaanKosong.tsx` (data kosong vs. pencarian tidak ditemukan).
- **Halaman galat**: 404 (`not-found.tsx`), 403 (`/akses-ditolak`), 500 (`error.tsx`, `global-error.tsx`).
- **Navigasi**: sidebar per peran + breadcrumbs (`src/components/ui/Breadcrumbs.tsx`).
- **Responsif**: tabel berubah menjadi kartu di layar ponsel, sidebar menjadi menu laci.
