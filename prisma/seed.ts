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

type JudulContoh = {
  judul: string;
  file: string;
  cakupan: "BAB1_LENGKAP" | "LATAR_BELAKANG";
  skorTotal: number;
  rekomendasi: StatusRekomendasi;
  skorKriteria: SkorContoh[];
  latarBelakang?: string;
  keputusan?: { jenis: "DISETUJUI" | "REVISI" | "DITOLAK"; catatan: string; hariLalu: number };
};

const LB_NADIA_REVISI =
  "Persaingan usaha kuliner, khususnya toko kue, semakin ketat seiring bertambahnya jumlah pelaku usaha baru. Pelaku usaha kini banyak memanfaatkan promosi melalui media sosial seperti Instagram, TikTok, dan WhatsApp untuk menjangkau konsumen.\nToko Kue Manis Sari telah melakukan promosi media sosial sejak dua tahun terakhir melalui unggahan foto produk, video singkat, dan potongan harga khusus pengikut. Namun minat beli konsumen yang melihat promosi tersebut belum meningkat sesuai harapan pemilik toko.\nPenelitian ini menggunakan pendekatan kuantitatif. Data dikumpulkan melalui kuesioner kepada pengikut akun media sosial Toko Kue Manis Sari dan dianalisis menggunakan regresi linier sederhana untuk mengetahui pengaruh promosi media sosial terhadap minat beli konsumen.";

/**
 * Contoh alur lengkap untuk satu mahasiswa: pengajuan ke-1 berisi 2 judul (Revisi dan Ditolak),
 * lalu pengajuan ke-2 berisi 2 judul baru yang menunggu keputusan. Id pengajuan tetap sama.
 */
const PUTARAN_CONTOH: Record<string, { hariLalu: number; judul: JudulContoh[] }[]> = {
  "2101073": [
    {
      hariLalu: 14,
      judul: [
        {
          judul: "Pengaruh Promosi Media Sosial terhadap Minat Beli Konsumen pada Toko Kue Manis Sari",
          file: "07-latar-belakang-tidak-sinkron.pdf",
          cakupan: "LATAR_BELAKANG",
          skorTotal: 56,
          rekomendasi: "TIDAK_SINKRON",
          keputusan: {
            jenis: "REVISI",
            hariLalu: 12,
            catatan:
              "Latar belakang membahas harga dan kualitas produk, padahal judul tentang promosi media sosial. Perbaiki latar belakang agar fokus pada promosi media sosial dan minat beli.",
          },
          skorKriteria: [
            { kode: "JUDUL_LATAR_BELAKANG", nama: "Judul – latar belakang", bobot: 20, skor: 40, saran: "Latar belakang belum membahas promosi media sosial yang disebut di judul." },
            { kode: "OBJEK_LOKASI", nama: "Objek & lokasi penelitian", bobot: 10, skor: 90, saran: "Objek Toko Kue Manis Sari sudah konsisten." },
            { kode: "KESESUAIAN_METODE", nama: "Kesesuaian metode", bobot: 15, skor: 55, saran: "Variabel di metode (harga, kualitas produk) tidak sama dengan variabel di judul." },
          ],
        },
        {
          judul: "Pengaruh Harga dan Kualitas Produk terhadap Keputusan Pembelian pada Toko Kue Manis Sari",
          file: "07-latar-belakang-tidak-sinkron.pdf",
          cakupan: "LATAR_BELAKANG",
          skorTotal: 78,
          rekomendasi: "DITERIMA",
          keputusan: {
            jenis: "DITOLAK",
            hariLalu: 12,
            catatan: "Topik harga dan kualitas produk terhadap keputusan pembelian sudah sangat umum. Pilih fokus yang lebih baru.",
          },
          skorKriteria: [
            { kode: "JUDUL_LATAR_BELAKANG", nama: "Judul – latar belakang", bobot: 20, skor: 80, saran: "Latar belakang sudah membahas harga dan kualitas produk." },
            { kode: "OBJEK_LOKASI", nama: "Objek & lokasi penelitian", bobot: 10, skor: 90, saran: "Objek konsisten." },
            { kode: "KESESUAIAN_METODE", nama: "Kesesuaian metode", bobot: 15, skor: 70, saran: "Regresi linier berganda sesuai dengan dua variabel bebas." },
          ],
        },
      ],
    },
    {
      hariLalu: 2,
      judul: [
        {
          judul: "Pengaruh Promosi Media Sosial terhadap Minat Beli Konsumen pada Toko Kue Manis Sari Padang",
          file: "08-latar-belakang-revisi.pdf",
          cakupan: "LATAR_BELAKANG",
          skorTotal: 84,
          rekomendasi: "DITERIMA",
          latarBelakang: LB_NADIA_REVISI,
          skorKriteria: [
            { kode: "JUDUL_LATAR_BELAKANG", nama: "Judul – latar belakang", bobot: 20, skor: 85, saran: "Latar belakang sudah fokus pada promosi media sosial dan minat beli." },
            { kode: "OBJEK_LOKASI", nama: "Objek & lokasi penelitian", bobot: 10, skor: 90, saran: "Objek dan lokasi konsisten." },
            { kode: "KESESUAIAN_METODE", nama: "Kesesuaian metode", bobot: 15, skor: 80, saran: "Regresi linier sederhana sesuai dengan satu variabel bebas di judul." },
          ],
        },
        {
          judul: "Pengaruh Konten Video TikTok terhadap Minat Beli Konsumen pada Toko Kue Manis Sari Padang",
          file: "08-latar-belakang-revisi.pdf",
          cakupan: "LATAR_BELAKANG",
          skorTotal: 68,
          rekomendasi: "TIDAK_SINKRON",
          latarBelakang: LB_NADIA_REVISI,
          skorKriteria: [
            { kode: "JUDUL_LATAR_BELAKANG", nama: "Judul – latar belakang", bobot: 20, skor: 62, saran: "Latar belakang membahas media sosial secara umum, belum khusus konten video TikTok." },
            { kode: "OBJEK_LOKASI", nama: "Objek & lokasi penelitian", bobot: 10, skor: 90, saran: "Objek dan lokasi konsisten." },
            { kode: "KESESUAIAN_METODE", nama: "Kesesuaian metode", bobot: 15, skor: 64, saran: "Jelaskan bagaimana konten video TikTok diukur sebagai variabel bebas." },
          ],
        },
      ],
    },
  ],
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

    // Pengajuan contoh dikenali dari judulnya yang bertanda modelVersi "seed"; judulnya ikut terhapus (cascade).
    const terhapus = await prisma.ajuan.deleteMany({
      where: { judul: { some: { modelVersi: PENANDA_SEED } } },
    });
    console.log(`Menghapus ${terhapus.count} data contoh lama.`);

    const pengaturanAktif = await prisma.pengaturanSyarat.findFirst({ where: { aktif: true }, select: { id: true } });
    const kaprodi = await prisma.pengguna.findFirst({ where: { peran: "KAPRODI" }, select: { id: true } });
    let jumlahDibuat = 0;

    for (const item of manifest) {
      const hasil = HASIL_CONTOH[item.nim];
      if (!hasil) {
        console.warn(`Dilewati: ${item.file} (hasil contoh untuk NIM ${item.nim} tidak ada).`);
        continue;
      }
      const identitas = { namaMahasiswa: item.namaMahasiswa, nim: item.nim };
      const putaran = PUTARAN_CONTOH[item.nim] ?? [
        {
          hariLalu: 0,
          judul: [
            {
              judul: item.judul,
              file: item.file,
              cakupan: item.expectedCakupan,
              skorTotal: hasil.skorTotal,
              rekomendasi: item.expectedRekomendasi,
              skorKriteria: [],
              keputusan: hasil.keputusan && { jenis: hasil.keputusan, catatan: "", hariLalu: 0 },
            } satisfies JudulContoh,
          ],
        },
      ];
      const terakhir = putaran.length;
      const waktu = (hariLalu: number) => new Date(Date.now() - hariLalu * HARI);

      const ajuan = await prisma.ajuan.create({
        data: { ...identitas, putaranKe: terakhir, putaranDiajukanPada: waktu(putaran[terakhir - 1].hariLalu), dibuatPada: waktu(putaran[0].hariLalu) },
      });
      for (const [i, p] of putaran.entries()) {
        for (const [u, j] of p.judul.entries()) {
          await prisma.pengajuan.create({
            data: {
              ...identitas,
              ajuanId: ajuan.id,
              putaran: i + 1,
              urutan: u + 1,
              arsip: i + 1 < terakhir,
              judul: j.judul,
              namaFile: j.file,
              pathFile: `samples/bab1/${j.file}`,
              cakupan: j.cakupan,
              statusAnalisis: "SELESAI",
              skorTotal: j.skorTotal,
              rekomendasi: j.rekomendasi,
              modelVersi: PENANDA_SEED,
              promptVersi: PENANDA_SEED,
              pengaturanId: pengaturanAktif?.id ?? null,
              dibuatPada: waktu(p.hariLalu),
              ...(j.latarBelakang && {
                teksDokumen: j.latarBelakang,
                bagianDokumen: { create: [{ kode: "LATAR_BELAKANG", isi: j.latarBelakang }] },
              }),
              skorKriteria: { create: j.skorKriteria.map((k) => ({ ...k, kutipan: [] })) },
              keputusan: j.keputusan && {
                create: {
                  keputusan: j.keputusan.jenis,
                  catatan: j.keputusan.catatan || null,
                  diputuskanPada: waktu(j.keputusan.hariLalu),
                  diputuskanOlehId: kaprodi?.id ?? null,
                },
              },
            },
          });
        }
      }
      // Status gabungan putaran terakhir (sama dengan hitungStatusAjuan di src/lib/aturan-pengajuan.ts).
      const kep = putaran[terakhir - 1].judul.map((j) => j.keputusan?.jenis ?? null);
      const status = kep.includes("DISETUJUI") ? "DISETUJUI" : kep.includes("REVISI") ? "REVISI" : kep.length && kep.every((k) => k === "DITOLAK") ? "DITOLAK" : null;
      await prisma.ajuan.update({ where: { id: ajuan.id }, data: { status } });

      jumlahDibuat += 1;
      const ringkas = putaran.map((p, i) => `ke-${i + 1}: ${p.judul.length} judul`).join(", ");
      console.log(`✓ ${item.namaMahasiswa} (${ringkas})`);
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