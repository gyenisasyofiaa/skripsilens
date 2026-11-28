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

      await prisma.pengajuan.create({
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
        },
      });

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