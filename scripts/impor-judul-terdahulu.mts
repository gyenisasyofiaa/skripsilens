/**
 * Mengimpor semua judul di public/templat/judul-terdahulu.csv ke tabel Judul Terdahulu, dengan
 * peminatan dari periode AKTIF (misal 5 peminatan: Sistem Cerdas, Data Sains, Artificial Intelligence,
 * Technopreneur, Networking).
 *
 * - Judul yang belum ada ditambahkan; judul yang sudah ada (judul sama, abaikan huruf besar/kecil
 *   dan tanda baca) tidak diduplikasi, tetapi disamakan dengan CSV (peminatan, status, nama, NO BP,
 *   tahun) untuk kolom yang terisi di CSV dan nilainya berbeda.
 * - Bawaan: label peminatan dari repository prodi dipertahankan. Kata kunci hanya dipakai bila label
 *   kosong atau bukan salah satu peminatan aktif.
 * - Dengan --klasifikasi-ulang: peminatan SEMUA judul ditentukan dari kata kunci (judul yang sudah ada
 *   ikut diperbarui). Bila skornya seri dan label repository termasuk yang seri, label itu dipakai.
 *   Judul yang tidak cocok kata kunci mana pun tetap memakai label repository.
 * - Tidak menghapus data apa pun dan tidak menyentuh skema database.
 *
 * Pemakaian:
 *   npm run judul:impor              -> hanya menampilkan rencana (tidak menulis apa pun)
 *   npm run judul:impor -- --terapkan -> menulis ke database, lalu menghitung ulang rekomendasi
 *   npm run judul:impor -- --klasifikasi-ulang [--terapkan] -> peminatan dari kata kunci
 *   npm run judul:impor -- --berkas data/lain.csv   -> memakai CSV lain (kolom: judul, peminatan, status, tahun)
 */
import { existsSync, readFileSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const terapkan = process.argv.includes("--terapkan");
const iBerkas = process.argv.indexOf("--berkas");
const berkas = iBerkas > -1 ? process.argv[iBerkas + 1] : "public/templat/judul-terdahulu.csv";
const tanpaDb = process.argv.includes("--tanpa-db");
const klasifikasiUlang = process.argv.includes("--klasifikasi-ulang");

const { PEMINATAN_DEFAULT } = await import("../src/lib/peminatan-default");
const { normalisasiJudul, tentukanPeminatan } = await import("../src/lib/rubrik-prodi");
const { csvKeObjek } = await import("../src/lib/csv");

type Peminatan = { nama: string; kataKunci: string[] };

/** Peminatan satu judul. Seri = lebih dari satu peminatan dengan jumlah kata kunci cocok terbanyak. */
function klasifikasi(judul: string, labelRepo: string | null, peminatan: Peminatan[]) {
  const hasil = tentukanPeminatan(judul, null, peminatan);
  const maks = Math.max(0, ...hasil.skor.map((s) => s.cocok.length));
  const seri = maks > 0 ? hasil.skor.filter((s) => s.cocok.length === maks) : [];
  const labelAktif = peminatan.find((p) => p.nama.toLowerCase() === (labelRepo ?? "").toLowerCase())?.nama ?? null;

  let pilihan: string | null;
  if (!klasifikasiUlang && labelAktif) pilihan = labelAktif;
  else if (seri.length > 1 && labelAktif && seri.some((s) => s.nama === labelAktif)) pilihan = labelAktif;
  else pilihan = hasil.terpilih ?? labelRepo;

  return { peminatan: pilihan, dariKataKunci: Boolean(hasil.terpilih), seri: seri.length > 1 ? seri : [] };
}

function bacaTahun(nilai: string | undefined) {
  const n = Number(nilai);
  return nilai?.trim() && Number.isInteger(n) && n >= 1990 && n <= 2100 ? n : null;
}

const { kolom, baris } = csvKeObjek(readFileSync(berkas, "utf-8"));
if (!kolom.includes("judul")) throw new Error(`Kolom "judul" tidak ditemukan di ${berkas}.`);

const prisma = tanpaDb ? null : (await import("../src/server/db/client")).prisma;
if (prisma && !process.env.DATABASE_URL) throw new Error("DATABASE_URL belum diatur.");

try {
  let peminatan: Peminatan[] = PEMINATAN_DEFAULT;
  if (prisma) {
    const host = new URL(process.env.DATABASE_URL!).hostname;
    const jenisDb = host.includes("supabase") ? "Supabase" : host === "localhost" || host === "127.0.0.1" ? "lokal (localhost)" : "server lain";
    console.log(`Database: ${jenisDb}`);
    const periode = await prisma.pengaturanSyarat.findFirst({
      where: { aktif: true },
      include: { peminatan: { orderBy: { urutan: "asc" } } },
    });
    if (periode && periode.peminatan.length > 0) {
      peminatan = periode.peminatan.map((p) => ({ nama: p.nama, kataKunci: p.kataKunci }));
      console.log(`Peminatan dari periode aktif ${periode.tahunAjaran} ${periode.semester}`);
    } else {
      console.log("Tidak ada periode aktif: memakai peminatan bawaan aplikasi.");
    }
  } else {
    console.log("Tanpa database (--tanpa-db): hanya simulasi klasifikasi dengan peminatan bawaan.");
  }
  console.log(`Peminatan (${peminatan.length}): ${peminatan.map((p) => p.nama).join(", ")}`);
  console.log(`Mode    : ${terapkan && prisma ? "TERAPKAN (menulis ke database)" : "RENCANA SAJA (tidak menulis apa pun)"}`);
  console.log(`Peminatan: ${klasifikasiUlang ? "ditentukan ulang dari kata kunci" : "label repository dipertahankan"}\n`);

  type Lama = { id: string; peminatan: string | null; status: string | null; nama: string | null; nomorBp: string | null; tahun: number | null };
  const sudahAda = new Map<string, Lama>();
  if (prisma) {
    const semua = await prisma.judulTerdahulu.findMany({
      select: { id: true, judul: true, peminatan: true, status: true, nama: true, nomorBp: true, tahun: true },
    });
    for (const { judul, ...j } of semua) sudahAda.set(normalisasiJudul(judul), j);
  }

  const baru: { judul: string; peminatan: string | null; status: string | null; nama: string | null; nomorBp: string | null; tahun: number | null }[] = [];
  const ubah: { id: string; judul: string; data: Partial<Omit<Lama, "id">>; ringkas: string[] }[] = [];
  const perStatus = new Map<string, number>();
  const seri: { judul: string; pilihan: string }[] = [];
  const tanpaKunci: { judul: string; label: string | null }[] = [];
  const berubahDariRepo: { judul: string; dari: string | null; ke: string | null }[] = [];
  const perPeminatan = new Map<string, number>();
  const dilihat = new Set<string>();

  for (const b of baris) {
    const judul = b.judul?.replace(/\s+/g, " ").trim().slice(0, 300) ?? "";
    const kunci = normalisasiJudul(judul);
    if (judul.length < 10 || dilihat.has(kunci)) continue;
    dilihat.add(kunci);

    const labelRepo = b.peminatan?.trim() || null;
    const k = klasifikasi(judul, labelRepo, peminatan);
    perPeminatan.set(k.peminatan ?? "(tanpa peminatan)", (perPeminatan.get(k.peminatan ?? "(tanpa peminatan)") ?? 0) + 1);
    if (!k.dariKataKunci) tanpaKunci.push({ judul, label: labelRepo });
    if (k.seri.length) seri.push({ judul, pilihan: k.seri.map((s) => `${s.nama} (${s.cocok.join(", ")})`).join(" vs ") });
    if ((k.peminatan ?? "").toLowerCase() !== (labelRepo ?? "").toLowerCase()) berubahDariRepo.push({ judul, dari: labelRepo, ke: k.peminatan });

    const isi = {
      peminatan: k.peminatan,
      status: b.status?.replace(/\s+/g, " ").trim().slice(0, 50) || null,
      nama: b.nama?.replace(/\s+/g, " ").trim().slice(0, 100) || null,
      nomorBp: b.nomor_bp?.trim().slice(0, 20) || null,
      tahun: bacaTahun(b.tahun),
    };
    perStatus.set(isi.status ?? "(tanpa status)", (perStatus.get(isi.status ?? "(tanpa status)") ?? 0) + 1);

    const ada = sudahAda.get(kunci);
    if (!ada) {
      baru.push({ judul, ...isi });
    } else {
      // Judul yang sudah ada disamakan dengan CSV: hanya kolom yang terisi di CSV dan nilainya berbeda.
      const data: Partial<Omit<Lama, "id">> = {};
      const ringkas: string[] = [];
      for (const kolom of ["peminatan", "status", "nama", "nomorBp", "tahun"] as const) {
        const nilai = isi[kolom];
        if (nilai !== null && nilai !== ada[kolom]) {
          (data as Record<string, unknown>)[kolom] = nilai;
          ringkas.push(`${kolom}: ${ada[kolom] ?? "-"} -> ${nilai}`);
        }
      }
      if (ringkas.length) ubah.push({ id: ada.id, judul, data, ringkas });
    }
  }

  console.log(`Judul di ${berkas}: ${dilihat.size}`);
  console.log("Peminatan hasil klasifikasi:");
  for (const p of [...peminatan.map((p) => p.nama), "(tanpa peminatan)"]) {
    const n = perPeminatan.get(p);
    if (n) console.log(`  ${p.padEnd(26)} ${n}`);
  }
  for (const [p, n] of perPeminatan) if (!peminatan.some((x) => x.nama === p) && p !== "(tanpa peminatan)") console.log(`  ${p.padEnd(26)} ${n} (label repository)`);

  console.log("Status:");
  for (const [st, n] of perStatus) console.log(`  ${st.padEnd(26)} ${n}`);

  console.log(`\nBerbeda dari label repository: ${berubahDariRepo.length} judul`);
  for (const x of berubahDariRepo) console.log(`  - [${x.dari ?? "-"} -> ${x.ke ?? "-"}] ${x.judul}`);
  if (seri.length) {
    console.log(`\nSkor kata kunci seri, ${seri.length} judul (dipakai label repository bila termasuk yang seri):`);
    for (const x of seri) console.log(`  - ${x.judul}\n      ${x.pilihan}`);
  }
  if (tanpaKunci.length) {
    console.log(`\nTidak cocok kata kunci mana pun (memakai label repository), ${tanpaKunci.length} judul:`);
    for (const x of tanpaKunci) console.log(`  - [${x.label ?? "-"}] ${x.judul}`);
  }

  if (prisma) {
    console.log(`\nAkan ditambahkan: ${baru.length} judul baru. Sudah ada: ${dilihat.size - baru.length} judul, ${ubah.length} di antaranya diperbarui.`);
    for (const x of ubah) console.log(`  ~ ${x.judul}\n      ${x.ringkas.join("; ")}`);
  }

  if (!prisma) {
    // Simulasi saja.
  } else if (!terapkan) {
    console.log("\nBelum ada yang ditulis. Jalankan dengan --terapkan untuk menyimpan.");
  } else if (baru.length === 0 && ubah.length === 0) {
    console.log("\nTidak ada yang perlu ditulis.");
  } else {
    await prisma.$transaction(async (tx) => {
      if (baru.length) await tx.judulTerdahulu.createMany({ data: baru });
      for (const x of ubah) await tx.judulTerdahulu.update({ where: { id: x.id }, data: x.data });
    });
    console.log(`\nTersimpan: ${baru.length} judul baru, ${ubah.length} judul lama diperbarui.`);

    // Judul terdahulu memengaruhi fakta duplikasi, jadi rekomendasi judul aktif dihitung ulang.
    const { jalankanInferensiBanyak } = await import("../src/server/pakar/index");
    const hasil = await jalankanInferensiBanyak({ arsip: false });
    console.log(`Rekomendasi dihitung ulang: ${hasil.berhasil} judul berhasil, ${hasil.gagal} gagal.`);
  }
} finally {
  await prisma?.$disconnect();
}
