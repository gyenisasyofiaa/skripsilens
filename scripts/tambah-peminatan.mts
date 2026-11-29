/**
 * Menambahkan peminatan bawaan baru (Artificial Intelligence, Technopreneur, Networking) ke periode
 * pengaturan syarat yang AKTIF, untuk database yang sudah berisi data (seed hanya mengisi database kosong).
 *
 * Aman dijalankan berulang kali:
 * - peminatan yang sudah ada di periode aktif (nama sama, abaikan huruf besar/kecil) dilewati;
 * - peminatan yang sudah ada TIDAK diubah atau dihapus;
 * - kata kunci yang sudah dipakai peminatan lain di periode itu tidak ikut ditambahkan,
 *   supaya satu kata kunci tidak menunjuk ke dua peminatan.
 *
 * Pemakaian:
 *   npm run peminatan:tambah              -> hanya menampilkan rencana (tidak menulis apa pun)
 *   npm run peminatan:tambah -- --terapkan -> menulis ke database, lalu menghitung ulang rekomendasi
 */
import { existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL belum diatur.");

const TARGET = ["Artificial Intelligence", "Technopreneur", "Networking"];
const terapkan = process.argv.includes("--terapkan");

const { PEMINATAN_DEFAULT } = await import("../src/lib/peminatan-default");
const { normalisasiJudul } = await import("../src/lib/rubrik-prodi");
const { prisma } = await import("../src/server/db/client");

const samakanNama = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
const host = new URL(process.env.DATABASE_URL).hostname;
const jenisDb = host.includes("supabase") ? "Supabase" : host === "localhost" || host === "127.0.0.1" ? "lokal (localhost)" : "server lain";

try {
  console.log(`Database: ${jenisDb}`);
  console.log(`Mode    : ${terapkan ? "TERAPKAN (menulis ke database)" : "RENCANA SAJA (tidak menulis apa pun)"}\n`);

  const periode = await prisma.pengaturanSyarat.findFirst({
    where: { aktif: true },
    include: { peminatan: { orderBy: { urutan: "asc" } } },
  });
  if (!periode) {
    console.log("Tidak ada periode aktif. Aktifkan periode di menu Pengaturan Syarat dulu.");
    process.exit(1);
  }

  console.log(`Periode aktif: ${periode.tahunAjaran} ${periode.semester}`);
  console.log(`Peminatan yang sudah ada (tidak diubah): ${periode.peminatan.map((p) => p.nama).join(", ") || "-"}\n`);

  const namaAda = new Set(periode.peminatan.map((p) => samakanNama(p.nama)));
  const kunciAda = new Map<string, string>();
  for (const p of periode.peminatan) for (const k of p.kataKunci) kunciAda.set(normalisasiJudul(k), p.nama);

  let urutan = Math.max(-1, ...periode.peminatan.map((p) => p.urutan)) + 1;
  const akanDibuat: { nama: string; kataKunci: string[]; urutan: number }[] = [];

  for (const nama of TARGET) {
    const bawaan = PEMINATAN_DEFAULT.find((p) => p.nama === nama);
    if (!bawaan) throw new Error(`"${nama}" tidak ada di PEMINATAN_DEFAULT. Pastikan perubahan PR #7 sudah ditarik.`);

    if (namaAda.has(samakanNama(nama))) {
      console.log(`- ${nama}: DILEWATI (sudah ada di periode aktif)`);
      continue;
    }

    const dipakaiLain = bawaan.kataKunci.filter((k) => kunciAda.has(normalisasiJudul(k)));
    const kataKunci = bawaan.kataKunci.filter((k) => !kunciAda.has(normalisasiJudul(k)));
    for (const k of kataKunci) kunciAda.set(normalisasiJudul(k), nama);

    akanDibuat.push({ nama, kataKunci, urutan: urutan++ });
    console.log(`+ ${nama}: DITAMBAHKAN dengan ${kataKunci.length} kata kunci`);
    if (dipakaiLain.length) {
      console.log(`    ${dipakaiLain.length} kata kunci tidak ikut karena sudah dipakai peminatan lain:`);
      for (const k of dipakaiLain) console.log(`      "${k}" -> ${kunciAda.get(normalisasiJudul(k))}`);
    }
  }

  if (akanDibuat.length === 0) {
    console.log("\nTidak ada yang perlu ditambahkan.");
  } else if (!terapkan) {
    console.log("\nBelum ada yang ditulis. Jalankan dengan --terapkan untuk menyimpan.");
  } else {
    await prisma.$transaction(async (tx) => {
      for (const p of akanDibuat) {
        // Cek ulang di dalam transaksi supaya dua proses bersamaan tidak membuat peminatan ganda.
        const ganda = await tx.peminatan.findFirst({
          where: { pengaturanId: periode.id, nama: { equals: p.nama, mode: "insensitive" } },
          select: { id: true },
        });
        if (!ganda) await tx.peminatan.create({ data: { pengaturanId: periode.id, ...p } });
      }
    });
    console.log(`\nTersimpan: ${akanDibuat.map((p) => p.nama).join(", ")}.`);

    // Peminatan memengaruhi fakta F6/F12, jadi rekomendasi sistem pakar judul aktif dihitung ulang.
    const { jalankanInferensiBanyak } = await import("../src/server/pakar/index");
    const hasil = await jalankanInferensiBanyak({ arsip: false });
    console.log(`Rekomendasi dihitung ulang: ${hasil.berhasil} judul berhasil, ${hasil.gagal} gagal.`);
  }
} finally {
  await prisma.$disconnect();
}
