/**
 * Sinkronkan Judul Terdahulu dengan Repository Skripsi IF UPI YPTK (REPOSITORY_PRODI_URL, bawaan
 * https://www.repository.if-upiyptk.info/). Sama seperti tombol "Sinkronkan dari repository" di aplikasi:
 * judul baru ditambahkan, peminatan/status/nama/NO BP/tahun judul lama diperbarui, tidak ada yang dihapus.
 *
 * Pemakaian:
 *   npm run judul:sinkron               -> hanya menampilkan rencana
 *   npm run judul:sinkron -- --terapkan -> menyimpan, lalu menghitung ulang rekomendasi
 * Bisa dijadwalkan (misal cron harian) supaya daftar judul selalu terbaru.
 */
import { existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL belum diatur.");
const terapkan = process.argv.includes("--terapkan");

const { URL_REPOSITORY, rencanakanSinkron, terapkanSinkron } = await import("../src/server/judul/sinkron");
const { prisma } = await import("../src/server/db/client");

try {
  console.log(`Sumber : ${URL_REPOSITORY}`);
  console.log(`Mode   : ${terapkan ? "TERAPKAN (menulis ke database)" : "RENCANA SAJA (tidak menulis apa pun)"}\n`);
  const r = await rencanakanSinkron();

  console.log(`Judul di repository: ${r.total}`);
  if (r.dariKataKunci) console.log(`(${r.dariKataKunci} judul tanpa label peminatan diberi peminatan dari kata kunci)`);
  console.log("Per peminatan:");
  for (const [n, j] of Object.entries(r.perPeminatan)) console.log(`  ${n.padEnd(26)} ${j}`);
  console.log("Per status:");
  for (const [n, j] of Object.entries(r.perStatus)) console.log(`  ${n.padEnd(26)} ${j}`);

  console.log(`\nAkan ditambahkan: ${r.baru.length}`);
  for (const b of r.baru) console.log(`  + [${b.peminatan ?? "-"} · ${b.status ?? "-"}] ${b.judul}`);
  console.log(`Akan diperbarui : ${r.ubah.length}`);
  for (const u of r.ubah) console.log(`  ~ ${u.judul}\n      ${u.ringkas.join("; ")}`);
  console.log(`Sudah sama      : ${r.tetap}`);

  if (!terapkan) {
    console.log("\nBelum ada yang ditulis. Jalankan dengan --terapkan untuk menyimpan.");
  } else if (r.baru.length + r.ubah.length === 0) {
    console.log("\nTidak ada yang perlu ditulis.");
  } else {
    const { ditambah, diperbarui } = await terapkanSinkron(r);
    console.log(`\nTersimpan: ${ditambah} judul baru, ${diperbarui} judul diperbarui.`);
    const { jalankanInferensiBanyak } = await import("../src/server/pakar/index");
    const hasil = await jalankanInferensiBanyak({ arsip: false });
    console.log(`Rekomendasi dihitung ulang: ${hasil.berhasil} judul berhasil, ${hasil.gagal} gagal.`);
  }
} finally {
  await prisma.$disconnect();
}
