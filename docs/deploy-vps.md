# Deploy SkripsiLens ke VPS

Panduan untuk VPS **Ubuntu 24.04** dengan database **Supabase**. PostgreSQL tidak perlu dipasang di VPS.
Susunan akhirnya:

```
Browser ──HTTPS──> Nginx (port 443, sertifikat Let's Encrypt) ──> Next.js (127.0.0.1:3000) ──> Supabase
```

Next.js hanya mendengarkan di `127.0.0.1`, jadi tidak bisa diakses langsung dari internet. Semua lalu lintas lewat Nginx dan HTTPS.

## 0. Sebelum mulai

- [ ] VPS dengan RAM **1 GB** cukup, asalkan swap di langkah 1 dibuat. Hasil ukur: aplikasi berjalan
      memakai sekitar 220 MB, tetapi `npm run build` memuncak sekitar 950 MB.
- [ ] Nama domain atau subdomain yang record **A**-nya sudah diarahkan ke IP VPS (contoh: `skripsilens.domainanda.id`).
- [ ] Data sudah ada di Supabase, RLS sudah aktif di semua tabel, dan **Data API dimatikan**
      (Supabase → Project Settings → Data API).
- [ ] Password akun Kaprodi **bukan** password bawaan `SkripsiLens2026`.

## 1. Amankan server (sebagai root, sekali saja)

```bash
apt update && apt upgrade -y
apt install -y git nginx ufw unattended-upgrades
dpkg-reconfigure -plow unattended-upgrades        # pembaruan keamanan otomatis

# Pengguna khusus aplikasi (jangan menjalankan aplikasi sebagai root)
adduser --disabled-password --gecos "" skripsilens

# Firewall: hanya SSH, HTTP, dan HTTPS
ufw allow OpenSSH
ufw allow "Nginx Full"
ufw enable

# WAJIB untuk RAM 1 GB: swap 2 GB agar build tidak dimatikan karena kehabisan memori
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo "/swapfile none swap sw 0 0" >> /etc/fstab
echo "vm.swappiness=10" > /etc/sysctl.d/99-swap.conf && sysctl --system   # pakai swap seperlunya saja
free -h    # baris Swap harus menunjukkan 2.0Gi
```

Disarankan: login SSH memakai kunci, lalu matikan login password dan login root
(`PasswordAuthentication no` dan `PermitRootLogin no` di `/etc/ssh/sshd_config`, lalu `systemctl restart ssh`).
**Pastikan login dengan kunci sudah berhasil sebelum mematikan password.**

## 2. Pasang Node.js 24

```bash
curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
apt install -y nodejs
node -v    # harus v24.x
```

## 3. Ambil kode dan isi konfigurasi (sebagai pengguna skripsilens)

```bash
su - skripsilens
git clone https://github.com/gyenisasyofiaa/skripsilens.git app
cd app
cp .env.example .env.local
nano .env.local          # isi DATABASE_URL (Supabase Session pooler + ?sslmode=require) dan GEMINI_API_KEY
chmod 600 .env.local
```

Bila repository privat, buat *deploy key* (kunci SSH hanya-baca) di GitHub → Settings → Deploy keys,
lalu clone dengan alamat `git@github.com:...`.

## 4. Pasang dependensi, cek database, dan build

```bash
npm ci
npx prisma generate
npx prisma migrate status     # harus "Database schema is up to date!"
npm run build                 # di RAM 1 GB bisa 5-15 menit karena memakai swap; tunggu sampai selesai
```

Bila build berhenti dengan pesan `Killed` atau `out of memory`, pastikan swap aktif (`free -h`),
lalu ulangi `npm run build`.

- **Jangan** menjalankan `prisma migrate reset` (menghapus semua data).
- **Jangan** menjalankan `npm run db:seed`: data sudah ada di Supabase.
- Bila `migrate status` menunjukkan migrasi baru, jalankan `npx prisma migrate deploy`, lalu aktifkan RLS
  untuk tabel baru di Supabase (SQL Editor: `alter table public."nama_tabel" enable row level security;`).

## 5. Salin berkas PDF yang sudah ada

Isi PDF pengajuan tersimpan di folder `storage/uploads/`, bukan di database. Salin dari laptop ke VPS
(jalankan di laptop, dari folder proyek):

```bash
scp -r storage/uploads skripsilens@IP_VPS:~/app/storage/
```

## 6. Jalankan sebagai layanan (systemd)

Sebagai root, buat `/etc/systemd/system/skripsilens.service`:

```ini
[Unit]
Description=SkripsiLens
After=network-online.target
Wants=network-online.target

[Service]
User=skripsilens
WorkingDirectory=/home/skripsilens/app
Environment=NODE_ENV=production
# Batasi heap Node agar sisa RAM cukup untuk sistem (VPS 1 GB).
Environment=NODE_OPTIONS=--max-old-space-size=384
ExecStart=/usr/bin/node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3000
Restart=always
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

```bash
systemctl daemon-reload
systemctl enable --now skripsilens
systemctl status skripsilens           # harus "active (running)"
journalctl -u skripsilens -f           # melihat log
```

## 7. Nginx dan HTTPS

Buat `/etc/nginx/sites-available/skripsilens` (ganti nama domain):

```nginx
server {
    listen 80;
    server_name skripsilens.domainanda.id;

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

```bash
ln -s /etc/nginx/sites-available/skripsilens /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

# Sertifikat HTTPS gratis; certbot otomatis mengalihkan HTTP ke HTTPS dan memperbarui sertifikat
apt install -y certbot python3-certbot-nginx
certbot --nginx -d skripsilens.domainanda.id
```

## 8. Uji setelah online

- [ ] `https://skripsilens.domainanda.id` terbuka dengan ikon gembok, dan `http://` dialihkan ke `https://`.
- [ ] Halaman apa pun tanpa login dialihkan ke `/masuk`.
- [ ] Login Kaprodi berhasil dengan password baru.
- [ ] Unggah satu pengajuan, analisis selesai, dan PDF lama bisa dibuka.
- [ ] `curl -I https://skripsilens.domainanda.id/masuk` menampilkan header `Content-Security-Policy`
      dan `Strict-Transport-Security`.

## Memperbarui aplikasi

```bash
su - skripsilens && cd app
git pull
npm ci
npx prisma migrate deploy      # hanya menerapkan migrasi baru, tidak menghapus data
exit
systemctl stop skripsilens     # RAM 1 GB: hentikan dulu agar build mendapat memori penuh
su - skripsilens -c "cd app && npm run build"
systemctl start skripsilens
```

## Bila Kaprodi lupa password

Aplikasi belum terhubung ke layanan email, jadi tautan reset tidak dikirim ke email. Setelah Kaprodi mengisi
form **Lupa password**, ambil tautannya dari log server (berlaku 30 menit, sekali pakai):

```bash
journalctl -u skripsilens --since "30 min ago" | grep -A1 "Untuk  :"
```

Buka tautan itu di browser lalu buat password baru. Nama dan email akun bisa diubah sendiri di menu **Akun Saya**.

## Catatan Supabase gratis

Proyek Supabase paket gratis **dijeda otomatis bila tidak ada aktivitas selama 7 hari**. Bila aplikasi
tiba-tiba gagal terhubung ke database, buka dasbor Supabase dan klik **Restore project**.

## Cadangan

- **Database:** paket gratis Supabase tidak menyimpan cadangan yang bisa diunduh. Ekspor berkala
  dari menu Ekspor di aplikasi, atau `pg_dump` dari laptop ke alamat Supabase.
- **PDF:** salin folder `~/app/storage/uploads` secara berkala, misalnya
  `scp -r skripsilens@IP_VPS:~/app/storage/uploads ./cadangan-uploads`.
