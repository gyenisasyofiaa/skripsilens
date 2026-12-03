# Deploy SkripsiLens ke VPS (langkah demi langkah)

Panduan ini ditulis untuk pemula dan diuji untuk susunan berikut:

- VPS **Ubuntu 22.04** (contoh: Biznet Gio NEO Lite, RAM 1 GB, 1 vCPU), login dengan kunci SSH
  sebagai pengguna biasa yang boleh `sudo` (contoh: `aogents`). Login `root` lewat SSH tidak dipakai.
- Database **Supabase** (PostgreSQL tidak dipasang di VPS).
- **Belum punya domain.** Kita memakai alamat gratis `<IP-dengan-strip>.sslip.io` yang otomatis
  mengarah ke IP VPS, supaya tetap bisa memakai HTTPS. Domain sendiri bisa dipasang belakangan (bagian 11).

Susunan akhirnya:

```
Browser ──HTTPS──> Nginx (port 443) ──> Next.js (127.0.0.1:3000) ──> Supabase
```

> **Kenapa tidak cukup `http://IP_VPS`?** Di mode produksi, cookie login dikirim dengan tanda `Secure`
> (`src/auth.ts`, konfigurasi NextAuth), jadi browser hanya menyimpannya lewat HTTPS. Lewat `http://` biasa,
> halaman memang terbuka, tetapi **login selalu kembali ke halaman masuk**. Karena itu HTTPS wajib,
> dan sslip.io membuatnya bisa tanpa membeli domain.

Di seluruh panduan, ganti contoh berikut dengan milik Anda:

| Contoh | Artinya |
| --- | --- |
| `139.190.102.133` | IP publik VPS |
| `139-190-102-133.sslip.io` | IP yang titiknya diganti strip, ditambah `.sslip.io` |
| `aogents` | nama pengguna SSH di VPS |
| `D:\SSH AOGENTS\gyenisasyofia` | lokasi kunci SSH privat di laptop |

**Jangan pernah menulis password atau API key asli di dokumen, chat, atau commit.** Isinya hanya
diketik di berkas `.env.local` di VPS (bagian 5).

---

## 0. Persiapan di Supabase (sekali saja)

1. **Ambil alamat database.** Buka proyek Supabase → tombol **Connect** (atas) → tab **Connection String**
   → pilih **Session pooler** (port **5432**). Salin alamatnya, bentuknya:
   `postgresql://postgres.xxxx:[YOUR-PASSWORD]@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres`
   - Ganti `[YOUR-PASSWORD]` dengan password database (tanpa kurung siku).
   - Tambahkan `?sslmode=require` di akhir.
   - Bila password mengandung karakter `@ : / ? # % &`, ganti password database di Supabase
     (Project Settings → Database → Reset database password) dengan yang hanya berisi huruf dan angka.
     Karakter itu merusak alamat database.
2. **Matikan Data API.** Project Settings → **Data API** → matikan. Aman untuk SkripsiLens: aplikasi
   terhubung langsung ke PostgreSQL lewat Prisma dan `pg`, tidak memakai `supabase-js` atau REST API
   Supabase sama sekali. Mematikannya menutup jalan akses data lewat internet di luar aplikasi.
3. **Aktifkan RLS** di semua tabel (Table Editor menandai tabel yang belum). Aplikasi tetap bisa
   membaca dan menulis karena terhubung sebagai pemilik tabel.

## 1. Masuk ke VPS

Di laptop (Windows), buka **PowerShell** atau terminal VS Code, lalu:

```powershell
ssh -i "D:\SSH AOGENTS\gyenisasyofia" aogents@139.190.102.133
```

Bila berhasil, baris perintah berubah menjadi `aogents@...:~$`. Semua perintah di bagian 2 sampai 10
diketik di sini (di VPS), bukan di laptop.

Tips menempel teks: di PowerShell, **klik kanan** = tempel. Perintah yang diawali `sudo` mungkin
meminta password pengguna `aogents` (saat mengetik password, layar memang tidak menampilkan apa pun).

## 2. Perbarui sistem dan pasang alat dasar

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git nginx ufw curl
```

Bila muncul layar ungu tentang layanan yang perlu di-restart, tekan **Enter** saja.

## 3. Firewall dan swap

```bash
# Firewall: hanya SSH, HTTP, dan HTTPS. Izinkan SSH DULU agar Anda tidak terkunci.
sudo ufw allow OpenSSH
sudo ufw allow "Nginx Full"
sudo ufw --force enable
sudo ufw status            # harus menampilkan OpenSSH dan Nginx Full: ALLOW

# Swap 2 GB. WAJIB untuk RAM 1 GB: tanpa ini `npm run build` mati karena kehabisan memori.
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo "/swapfile none swap sw 0 0" | sudo tee -a /etc/fstab
echo "vm.swappiness=10" | sudo tee /etc/sysctl.d/99-swap.conf
sudo sysctl --system
free -h                    # baris "Swap:" harus menunjukkan 2.0Gi
```

Biznet Gio juga punya firewall sendiri di panel (Security Group). Bila nanti situs tidak bisa dibuka
dari browser, pastikan port **22, 80, dan 443** diizinkan di panel Biznet Gio.

## 4. Pasang Node.js 24

```bash
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs
node -v                    # harus v24.x
npm -v
```

## 5. Ambil kode dan isi konfigurasi

```bash
cd ~
git clone https://github.com/gyenisasyofiaa/skripsilens.git
cd skripsilens
cp .env.example .env.local
nano .env.local
```

Buat dulu kunci rahasia untuk login (NextAuth). Perintah ini mencetak satu baris acak; salin hasilnya:

```bash
openssl rand -base64 33
```

Di editor `nano`, isi empat baris ini (hapus atau biarkan baris lain yang diawali `#`):

```env
DATABASE_URL=postgresql://postgres.xxxx:PASSWORD_DB@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres?sslmode=require
AUTH_SECRET=HASIL_OPENSSL_RAND_DI_ATAS
GEMINI_API_KEY=ISI_KUNCI_GEMINI_ANDA
GEMINI_MODEL=gemini-3.5-flash-lite
```

`AUTH_SECRET` dipakai NextAuth untuk mengenkripsi cookie sesi. Tanpa baris ini aplikasi gagal saat login
(log berisi `MissingSecret`). Jangan dibagikan; bila diganti, semua pengguna cukup masuk ulang.

Simpan dan keluar: tekan **Ctrl+O**, **Enter**, lalu **Ctrl+X**. Kemudian kunci berkasnya agar
hanya Anda yang bisa membaca:

```bash
chmod 600 .env.local
```

## 6. Pasang dependensi, cek database, dan build

```bash
npm ci                         # memasang paket persis sesuai package-lock.json (2-5 menit)
npx prisma migrate status
```

Baca hasil `migrate status`:

- **`Database schema is up to date!`** → database sudah siap. Lanjut ke `npm run build`.
- **`Following migrations have not yet been applied`** → jalankan `npx prisma migrate deploy`
  (hanya menambah tabel/kolom baru, tidak menghapus data), lalu aktifkan RLS untuk tabel baru di Supabase.
- **Database masih kosong** (proyek Supabase baru) → jalankan `npx prisma migrate deploy`, lalu
  `npm run db:seed` untuk membuat akun awal (lihat README), dan langsung ganti password-nya setelah login.

Lalu build:

```bash
npm run build                  # di RAM 1 GB bisa 5-15 menit karena memakai swap. Tunggu sampai selesai.
```

Build berhasil bila diakhiri daftar halaman (`Route (app) ...`) tanpa tulisan `Error`.

- Bila berhenti dengan `Killed` atau `out of memory`: cek `free -h` (swap harus 2.0Gi), lalu ulangi.
- Bila ada `Can't reach database server` atau `P1001`: periksa `DATABASE_URL` (Session pooler,
  port 5432, password benar, ada `?sslmode=require`), dan pastikan proyek Supabase tidak sedang dijeda.
- **Jangan** menjalankan `npx prisma migrate reset`: perintah itu **menghapus semua data**.

## 7. Jalankan aplikasi sebagai layanan (systemd)

Layanan systemd membuat aplikasi otomatis jalan lagi setelah crash atau VPS restart.

```bash
sudo nano /etc/systemd/system/skripsilens.service
```

Tempel isi berikut (ganti `aogents` bila nama pengguna Anda berbeda), lalu simpan (Ctrl+O, Enter, Ctrl+X):

```ini
[Unit]
Description=SkripsiLens
After=network-online.target
Wants=network-online.target

[Service]
User=aogents
WorkingDirectory=/home/aogents/skripsilens
Environment=NODE_ENV=production
# Batasi memori Node agar sisa RAM cukup untuk sistem (VPS 1 GB).
Environment=NODE_OPTIONS=--max-old-space-size=384
ExecStart=/usr/bin/node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3000
Restart=always
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

Nyalakan:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now skripsilens
sudo systemctl status skripsilens      # harus "active (running)". Tekan q untuk keluar.
curl -I http://127.0.0.1:3000/masuk    # harus "HTTP/1.1 200 OK"
```

Melihat log bila ada masalah: `sudo journalctl -u skripsilens -n 50` (atau `-f` untuk mengikuti terus,
keluar dengan Ctrl+C).

## 8. Nginx sebagai pintu depan

```bash
sudo nano /etc/nginx/sites-available/skripsilens
```

Tempel (ganti nama host bila IP Anda berbeda):

```nginx
server {
    listen 80;
    server_name 139-190-102-133.sslip.io;

    # Total PDF per pengajuan dibatasi 4 MB (src/lib/batas-unggah.ts).
    client_max_body_size 5m;
    server_tokens off;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 120s;
    }
}
```

Aktifkan:

```bash
sudo ln -s /etc/nginx/sites-available/skripsilens /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t                  # harus "syntax is ok" dan "test is successful"
sudo systemctl reload nginx
```

Sekarang `http://139-190-102-133.sslip.io` sudah bisa dibuka di browser (login belum bisa, tunggu bagian 9).

## 9. HTTPS gratis (Let's Encrypt)

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d 139-190-102-133.sslip.io
```

Certbot akan bertanya:

1. **Email**: isi email Anda (untuk pemberitahuan sertifikat hampir habis).
2. **Terms of Service**: ketik `Y`.
3. **Berbagi email dengan EFF**: `N` juga boleh.

Bila berhasil muncul `Successfully deployed certificate`. Certbot otomatis mengalihkan `http://` ke
`https://` dan memperbarui sertifikat sendiri tiap ~60 hari. Cek pembaruan otomatis:

```bash
sudo certbot renew --dry-run
```

Bila certbot gagal karena batas jumlah sertifikat (`too many certificates`), ganti nama host di
bagian 8 dan 9 dengan `139.190.102.133.nip.io` (layanan serupa), lalu ulangi.

## 10. Uji setelah online

Buka **`https://139-190-102-133.sslip.io`** di browser.

- [ ] Ada ikon gembok, dan `http://` dialihkan ke `https://`.
- [ ] Halaman apa pun tanpa login dialihkan ke `/masuk`.
- [ ] Login Kaprodi berhasil, dan **password bukan** bawaan `SkripsiLens2026`
      (ganti di menu **Akun Saya** bila masih).
- [ ] Unggah satu pengajuan dan analisis selesai sampai muncul rekomendasi.

PDF yang diunggah lewat VPS disimpan di `~/skripsilens/storage/uploads/`. Aplikasi sendiri hanya
memakai teks hasil ekstraksi yang ada di database, jadi PDF lama dari laptop tidak wajib disalin. Bila
ingin tetap menyalinnya, jalankan **di laptop** dari folder proyek:

```powershell
scp -i "D:\SSH AOGENTS\gyenisasyofia" -r storage/uploads aogents@139.190.102.133:~/skripsilens/storage/
```

## 11. Nanti, bila sudah punya domain

1. Di pengelola domain, buat record **A** yang mengarah ke `139.190.102.133`, tunggu beberapa menit.
2. Di VPS, ubah `server_name` pada `/etc/nginx/sites-available/skripsilens` menjadi domain baru
   (boleh dua sekaligus: `server_name domainanda.id 139-190-102-133.sslip.io;`).
3. `sudo nginx -t && sudo systemctl reload nginx`
4. `sudo certbot --nginx -d domainanda.id`

## Memperbarui aplikasi setelah ada perubahan di GitHub

```bash
cd ~/skripsilens
git pull
npm ci
npx prisma migrate deploy          # hanya menerapkan migrasi baru, tidak menghapus data
sudo systemctl stop skripsilens    # RAM 1 GB: hentikan dulu agar build mendapat memori penuh
npm run build
sudo systemctl start skripsilens
```

Selama build (beberapa menit), situs menampilkan `502 Bad Gateway`. Itu normal.

> **Sekali saja, saat pertama memperbarui ke versi NextAuth:** sebelum `npm run build`, tambahkan
> `AUTH_SECRET` ke `.env.local` (lihat bagian 5: `openssl rand -base64 33`, lalu
> `echo "AUTH_SECRET=HASILNYA" >> .env.local`). Migrasi `nextauth_jwt` menghapus tabel sesi lama,
> jadi setelah restart semua pengguna perlu masuk ulang satu kali.

## Bila Kaprodi lupa password

Aplikasi belum terhubung ke layanan email, jadi tautan reset tidak dikirim ke email. Setelah Kaprodi mengisi
form **Lupa password**, ambil tautannya dari log server (berlaku 30 menit, sekali pakai):

```bash
sudo journalctl -u skripsilens --since "30 min ago" | grep -A1 "Untuk  :"
```

Buka tautan itu di browser lalu buat password baru. Nama dan email akun bisa diubah sendiri di menu **Akun Saya**.

## Masalah yang sering terjadi

| Gejala | Penyebab dan solusi |
| --- | --- |
| `Permission denied (publickey)` saat SSH | Lokasi kunci salah atau pengguna salah. Pakai `-i "lokasi kunci"` dan `aogents@`, bukan `root@`. |
| Login selalu kembali ke halaman masuk | Membuka lewat `http://` atau lewat IP langsung. Pakai `https://139-190-102-133.sslip.io`. |
| Error `MissingSecret` di log, login gagal | `AUTH_SECRET` belum ada di `.env.local`. Tambahkan (bagian 5), lalu `sudo systemctl restart skripsilens`. |
| `502 Bad Gateway` | Aplikasi belum jalan. Cek `sudo systemctl status skripsilens` dan `sudo journalctl -u skripsilens -n 50`. |
| Situs tidak bisa dibuka sama sekali | Port 80/443 tertutup di firewall panel Biznet Gio, atau `sudo ufw status` belum mengizinkan Nginx Full. |
| `413 Request Entity Too Large` saat unggah | Baris `client_max_body_size 5m;` belum ada di konfigurasi Nginx. |
| Tiba-tiba gagal terhubung ke database | Proyek Supabase gratis **dijeda setelah 7 hari tanpa aktivitas**. Buka dasbor Supabase dan klik **Restore project**. |
| Analisis Gemini gagal | Periksa `GEMINI_API_KEY` dan `GEMINI_MODEL` di `.env.local`, lalu `sudo systemctl restart skripsilens`. |

Setiap kali `.env.local` diubah, jalankan `sudo systemctl restart skripsilens` agar terbaca.

## Keamanan

- Bila password database atau API key pernah tertempel di chat, email, atau tangkapan layar,
  **buat yang baru** (Supabase: Reset database password; Google AI Studio: hapus kunci lama, buat baru),
  lalu perbarui `.env.local` dan restart layanan.
- Pembaruan keamanan otomatis Ubuntu: `sudo apt install -y unattended-upgrades && sudo dpkg-reconfigure -plow unattended-upgrades`.
- Login SSH sudah memakai kunci. Setelah yakin bisa masuk dengan kunci, matikan login password:
  set `PasswordAuthentication no` di `/etc/ssh/sshd_config`, lalu `sudo systemctl restart ssh`.
  **Jangan tutup jendela SSH yang sedang terbuka** sampai login baru di jendela lain berhasil.

## Cadangan

- **Database:** paket gratis Supabase tidak menyediakan cadangan yang bisa diunduh. Ekspor berkala
  dari menu Ekspor di aplikasi, atau `pg_dump` dari laptop ke alamat Supabase.
- **PDF:** salin `~/skripsilens/storage/uploads` secara berkala, misalnya dari laptop:
  `scp -i "D:\SSH AOGENTS\gyenisasyofia" -r aogents@139.190.102.133:~/skripsilens/storage/uploads ./cadangan-uploads`
