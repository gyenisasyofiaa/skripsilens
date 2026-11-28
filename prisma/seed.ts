import { readFileSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { randomBytes, scrypt } from "node:crypto";
import { promisify } from "node:util";
import { PrismaClient } from "../src/generated/prisma/client";
import type { StatusRekomendasi } from "../src/types/analisis";
import { csvKeObjek } from "../src/lib/csv";
import { PEMINATAN_DEFAULT, SYARAT_CONTOH } from "../src/lib/peminatan-default";

process.loadEnvFile(".env.local");

type ItemManifest = {
  file: string;
  namaMahasiswa: string;
  nim: string;
  judul: string;
  expectedRekomendasi: StatusRekomendasi;
  expectedCakupan: "BAB1_LENGKAP" | "LATAR_BELAKANG";
};

type HasilContoh = {
  skorTotal: number;
  keputusan?: "DISETUJUI" | "REVISI" | "DITOLAK";
};

const PENANDA_SEED = "seed";
const HARI = 24 * 60 * 60 * 1000;

type SkorContoh = { kode: string; nama: string; bobot: number; skor: number; saran: string };

/**
 * Contoh alur revisi: pengajuan ke-1 diputuskan REVISI, lalu mahasiswa mengunggah
 * pengajuan ke-2 (id pengajuan tetap). Versi ke-1 disimpan di tabel versi_pengajuan.
 */
const REVISI_CONTOH: Record<
  string,
  {
    versi1: { skorKriteria: SkorContoh[]; catatan: string; diajukanHariLalu: number; diputuskanHariLalu: number };
    versi2: { file: string; judul: string; latarBelakang: string; skorTotal: number; rekomendasi: StatusRekomendasi; skorKriteria: SkorContoh[]; diajukanHariLalu: number };
  }
> = {
  "2101073": {
    versi1: {
      diajukanHariLalu: 14,
      diputuskanHariLalu: 12,
      catatan:
        "Latar belakang membahas harga dan kualitas produk, padahal judul tentang promosi media sosial. Perbaiki latar belakang agar fokus pada promosi media sosial dan minat beli.",
      skorKriteria: [
        { kode: "JUDUL_LATAR_BELAKANG", nama: "Judul – latar belakang", bobot: 20, skor: 40, saran: "Latar belakang belum membahas promosi media sosial yang disebut di judul." },
        { kode: "OBJEK_LOKASI", nama: "Objek & lokasi penelitian", bobot: 10, skor: 90, saran: "Objek Toko Kue Manis Sari sudah konsisten." },
        { kode: "KESESUAIAN_METODE", nama: "Kesesuaian metode", bobot: 15, skor: 55, saran: "Variabel di metode (harga, kualitas produk) tidak sama dengan variabel di judul." },
      ],
    },
    versi2: {
      file: "08-latar-belakang-revisi.pdf",
      latarBelakang:
        "Persaingan usaha kuliner, khususnya toko kue, semakin ketat seiring bertambahnya jumlah pelaku usaha baru. Pelaku usaha kini banyak memanfaatkan promosi melalui media sosial seperti Instagram, TikTok, dan WhatsApp untuk menjangkau konsumen.\nToko Kue Manis Sari telah melakukan promosi media sosial sejak dua tahun terakhir melalui unggahan foto produk, video singkat, dan potongan harga khusus pengikut. Namun minat beli konsumen yang melihat promosi tersebut belum meningkat sesuai harapan pemilik toko.\nPenelitian ini menggunakan pendekatan kuantitatif. Data dikumpulkan melalui kuesioner kepada pengikut akun media sosial Toko Kue Manis Sari dan dianalisis menggunakan regresi linier sederhana untuk mengetahui pengaruh promosi media sosial terhadap minat beli konsumen.",
      judul: "Pengaruh Promosi Media Sosial terhadap Minat Beli Konsumen pada Toko Kue Manis Sari Padang",
      skorTotal: 84,
      rekomendasi: "DITERIMA",
      diajukanHariLalu: 2,
      skorKriteria: [
        { kode: "JUDUL_LATAR_BELAKANG", nama: "Judul – latar belakang", bobot: 20, skor: 85, saran: "Latar belakang sudah fokus pada promosi media sosial dan minat beli." },
        { kode: "OBJEK_LOKASI", nama: "Objek & lokasi penelitian", bobot: 10, skor: 90, saran: "Objek dan lokasi konsisten." },
        { kode: "KESESUAIAN_METODE", nama: "Kesesuaian metode", bobot: 15, skor: 80, saran: "Regresi linier sederhana sesuai dengan satu variabel bebas di judul." },
      ],
    },
  },
};

// Sama dengan src/server/auth/password.ts (file itu memakai "server-only", jadi tidak bisa diimpor di sini).
async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = (await promisify(scrypt)(password, salt, 64)) as Buffer;
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

const AKUN_AWAL = [
  { nama: "Admin Prodi", email: "admin@skripsilens.local", peran: "ADMIN" as const },
  { nama: "Kaprodi Informatika", email: "kaprodi@skripsilens.local", peran: "KAPRODI" as const },
];

const HASIL_CONTOH: Record<string, HasilContoh> = {
  "2101027": { skorTotal: 84, keputusan: "DISETUJUI" },
  "2101011": { skorTotal: 67 },
  "2101042": { skorTotal: 41 },
  "2101055": { skorTotal: 58, keputusan: "REVISI" },
  "2101034": { skorTotal: 79 },
  "2101068": { skorTotal: 82 },
  "2101073": { skorTotal: 56 },
};

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL belum diisi di file .env.local");
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

  try {
    const manifest: ItemManifest[] = JSON.parse(
      readFileSync("samples/bab1/manifest.json", "utf-8"),
    );

    const terhapus = await prisma.pengajuan.deleteMany({
      where: { modelVersi: PENANDA_SEED },
    });
    console.log(`Menghapus ${terhapus.count} data contoh lama.`);

    let jumlahDibuat = 0;

    for (const item of manifest) {
      const hasil = HASIL_CONTOH[item.nim];
      if (!hasil) {
        console.warn(`Dilewati: ${item.file} (hasil contoh untuk NIM ${item.nim} tidak ada).`);
        continue;
      }

      const revisi = REVISI_CONTOH[item.nim];
      const dibuat = await prisma.pengajuan.create({
        data: {
          namaMahasiswa: item.namaMahasiswa,
          nim: item.nim,
          judul: item.judul,
          namaFile: item.file,
          pathFile: `samples/bab1/${item.file}`,
          cakupan: item.expectedCakupan,
          statusAnalisis: "SELESAI",
          skorTotal: hasil.skorTotal,
          rekomendasi: item.expectedRekomendasi,
          modelVersi: PENANDA_SEED,
          promptVersi: PENANDA_SEED,
          keputusan: hasil.keputusan ? { create: { keputusan: hasil.keputusan } } : undefined,
          ...(revisi && { dibuatPada: new Date(Date.now() - revisi.versi1.diajukanHariLalu * HARI) }),
        },
      });

      if (revisi) {
        const { versi1, versi2 } = revisi;
        const kaprodi = await prisma.pengguna.findFirst({ where: { peran: "KAPRODI" }, select: { nama: true } });
        await prisma.versiPengajuan.create({
          data: {
            pengajuanId: dibuat.id,
            versiKe: 1,
            judul: item.judul,
            namaFile: item.file,
            pathFile: `samples/bab1/${item.file}`,
            cakupan: item.expectedCakupan,
            skorTotal: hasil.skorTotal,
            rekomendasi: item.expectedRekomendasi,
            skorKriteria: versi1.skorKriteria.map((k) => ({ ...k, dinilai: true })),
            modelVersi: PENANDA_SEED,
            keputusan: "REVISI",
            catatan: versi1.catatan,
            diputuskanPada: new Date(Date.now() - versi1.diputuskanHariLalu * HARI),
            diputuskanOlehNama: kaprodi?.nama ?? "Kaprodi Informatika",
            diajukanPada: dibuat.dibuatPada,
          },
        });
        await prisma.pengajuan.update({
          where: { id: dibuat.id },
          data: {
            versiKe: 2,
            versiDiajukanPada: new Date(Date.now() - versi2.diajukanHariLalu * HARI),
            judul: versi2.judul,
            namaFile: versi2.file,
            pathFile: `samples/bab1/${versi2.file}`,
            skorTotal: versi2.skorTotal,
            rekomendasi: versi2.rekomendasi,
            skorKriteria: { create: versi2.skorKriteria.map((k) => ({ ...k, kutipan: [] })) },
            teksDokumen: versi2.latarBelakang,
            bagianDokumen: { create: [{ kode: "LATAR_BELAKANG", isi: versi2.latarBelakang }] },
          },
        });
        console.log(`  ↳ ${item.namaMahasiswa}: pengajuan ke-2 (revisi) ditambahkan, ke-1 masuk riwayat.`);
      }

      jumlahDibuat += 1;
      console.log(`✓ ${item.namaMahasiswa} (${item.expectedRekomendasi})`);
    }

    console.log(`Selesai: ${jumlahDibuat} pengajuan contoh dibuat.`);

    // Judul terdahulu dari templat (judul & peminatan dari Repository Skripsi IF UPI YPTK) jika tabel masih kosong.
    if ((await prisma.judulTerdahulu.count()) === 0) {
      const { baris } = csvKeObjek(readFileSync("public/templat/judul-terdahulu.csv", "utf-8"));
      const data = baris.map((b) => ({ judul: b.judul, peminatan: b.peminatan || null, status: b.status || null }));
      await prisma.judulTerdahulu.createMany({ data });
      console.log(`${data.length} judul terdahulu dimuat dari templat.`);
    }

    // Periode contoh hanya dibuat jika belum ada periode sama sekali, agar pengaturan Kaprodi tidak tertimpa.
    if ((await prisma.pengaturanSyarat.count()) === 0) {
      await prisma.pengaturanSyarat.create({
        data: {
          tahunAjaran: "2026/2027",
          semester: "GANJIL",
          aktif: true,
          ...SYARAT_CONTOH,
          peminatan: { create: PEMINATAN_DEFAULT.map((p, urutan) => ({ ...p, urutan })) },
        },
      });
      console.log("Periode contoh 2026/2027 Ganjil dibuat (angka syarat hanya contoh, sesuaikan di Pengaturan).");
    }

    // Akun awal hanya dibuat jika belum ada akun sama sekali. Segera ganti passwordnya setelah masuk.
    if ((await prisma.pengguna.count()) === 0) {
      const password = process.env.SEED_PASSWORD || "SkripsiLens2026";
      for (const akun of AKUN_AWAL) {
        await prisma.pengguna.create({ data: { ...akun, hashPassword: await hashPassword(password) } });
      }
      console.log("Akun awal dibuat (password sama untuk keduanya, segera ganti di menu Akun saya):");
      for (const akun of AKUN_AWAL) console.log(`  ${akun.peran.padEnd(7)} ${akun.email} / ${password}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});