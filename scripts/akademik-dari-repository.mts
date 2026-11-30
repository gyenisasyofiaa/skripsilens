/**
 * Buat Data Akademik SEMENTARA (dummy) dari mahasiswa di Repository Skripsi IF UPI YPTK, untuk menguji
 * checklist syarat sebelum file asli dari bagian akademik tersedia.
 *
 * - Nama dan NO BP diambil dari Judul Terdahulu di database (hasil `npm run judul:sinkron -- --terapkan`).
 *   Bila database belum berisi NO BP, data diambil langsung dari repository (perlu internet).
 * - Default hanya mahasiswa berstatus "Dalam Proses" (yang akan/sedang mengajukan skripsi).
 * - SKS total, SKS peminatan, KP, KRS, dan mata kuliah lulus adalah NILAI KARANGAN mengikuti syarat
 *   periode aktif: sekitar 80% lolos, sisanya gagal di satu butir (SKS total, SKS peminatan, KP, KRS,
 *   atau mata kuliah wajib). Nilainya tetap sama setiap kali dijalankan.
 *
 * Pemakaian:
 *   npm run akademik:dari-repository                       -> tulis data-akademik-sementara.csv saja
 *   npm run akademik:dari-repository -- --keluar x.csv     -> nama file lain
 *   npm run akademik:dari-repository -- --semua            -> semua status (termasuk Sudah Wisuda)
 *   npm run akademik:dari-repository -- --gagal 30         -> porsi yang sengaja gagal (persen, bawaan 20)
 *   npm run akademik:dari-repository -- --terapkan         -> juga tambahkan ke periode AKTIF di database
 *
 * --terapkan hanya MENAMBAH NO BP yang belum ada di periode aktif; data akademik yang sudah ada
 * (misal hasil impor asli) dan koreksi manual Kaprodi tidak diubah atau dihapus. File CSV-nya juga bisa diimpor manual lewat
 * menu Data Akademik (impor di sana MENGGANTI seluruh data periode yang dipilih).
 */
import { existsSync, writeFileSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL belum diatur.");

const argumen = process.argv.slice(2);
const nilaiOpsi = (nama: string) => {
  const i = argumen.indexOf(nama);
  return i >= 0 ? argumen[i + 1] : undefined;
};
const terapkan = argumen.includes("--terapkan");
const semuaStatus = argumen.includes("--semua");
const keluar = nilaiOpsi("--keluar") ?? "data-akademik-sementara.csv";
const persenGagal = Number(nilaiOpsi("--gagal") ?? 20);
if (!Number.isFinite(persenGagal) || persenGagal < 0 || persenGagal > 100) throw new Error("--gagal harus 0 sampai 100.");

const { buatBarisSementara, keCsvAkademik, pilihMahasiswa, tanpaSkenario, KETERANGAN_SKENARIO } = await import("../src/lib/akademik-sementara");
const { ambilPengaturanAktif } = await import("../src/server/syarat/index");
const { prisma } = await import("../src/server/db/client");

try {
  const pengaturan = await ambilPengaturanAktif();
  const syarat = {
    minSksTotal: pengaturan?.minSksTotal ?? 130,
    minSksPeminatan: pengaturan?.minSksPeminatan ?? 15,
    mataKuliahWajib: pengaturan?.mataKuliahWajib ?? ["Metodologi Penelitian"],
  };
  console.log(
    pengaturan
      ? `Periode aktif : ${pengaturan.tahunAjaran} ${pengaturan.semester}`
      : "Periode aktif : (belum ada, memakai syarat bawaan)",
  );
  console.log(
    `Syarat        : SKS ≥ ${syarat.minSksTotal}, peminatan ≥ ${syarat.minSksPeminatan}, MK wajib: ${
      syarat.mataKuliahWajib.join(", ") || "-"
    }`,
  );

  let sumber = "database (Judul Terdahulu)";
  let daftar = await prisma.judulTerdahulu.findMany({
    where: { nomorBp: { not: null } },
    select: { nomorBp: true, nama: true, status: true },
  });
  if (daftar.length === 0) {
    const { ambilDariRepository, URL_REPOSITORY } = await import("../src/server/judul/sinkron");
    sumber = `langsung dari ${URL_REPOSITORY}`;
    console.log("Database belum berisi NO BP, mengambil dari repository...");
    daftar = await ambilDariRepository();
  }
  const mahasiswa = pilihMahasiswa(daftar, { semuaStatus });
  console.log(`Sumber        : ${sumber}`);
  console.log(`Mahasiswa     : ${mahasiswa.length} (${semuaStatus ? "semua status" : "status Dalam Proses"})\n`);
  if (mahasiswa.length === 0) {
    console.log("Tidak ada mahasiswa dengan NO BP valid. Jalankan dulu: npm run judul:sinkron -- --terapkan");
    process.exitCode = 1;
  } else {
    const baris = mahasiswa.map((m) => buatBarisSementara(m, syarat, persenGagal));
    writeFileSync(keluar, keCsvAkademik(baris));

    const gagal = baris.filter((b) => b.skenario);
    console.log(`Lolos semua syarat : ${baris.length - gagal.length}`);
    console.log(`Sengaja gagal      : ${gagal.length}`);
    for (const b of gagal) {
      console.log(`  - ${b.nomorBp} ${(b.nama ?? "").padEnd(30)} ${KETERANGAN_SKENARIO[b.skenario!]}`);
    }
    console.log(`\nFile ditulis: ${keluar}  (DATA SEMENTARA, bukan data akademik asli)`);

    if (!terapkan) {
      console.log("Database tidak diubah. Jalankan dengan --terapkan untuk menambahkannya ke periode aktif.");
    } else if (!pengaturan) {
      console.log("Tidak ada periode aktif, jadi tidak ada yang ditulis ke database.");
    } else {
      const { count } = await prisma.dataAkademik.createMany({
        data: baris.map((b) => ({ ...tanpaSkenario(b), pengaturanId: pengaturan.id })),
        skipDuplicates: true,
      });
      console.log(`Ditambahkan ke periode aktif: ${count} mahasiswa (${baris.length - count} sudah ada, dibiarkan).`);
      if (count) {
        // Koreksi manual Kaprodi sengaja tidak dihapus: data ini dummy, koreksi tetap yang berlaku.
        const { jalankanInferensiBanyak } = await import("../src/server/pakar/index");
        const hasil = await jalankanInferensiBanyak({ arsip: false });
        console.log(`Rekomendasi dihitung ulang: ${hasil.berhasil} judul berhasil, ${hasil.gagal} gagal.`);
      }
    }
  }
} finally {
  await prisma.$disconnect();
}
