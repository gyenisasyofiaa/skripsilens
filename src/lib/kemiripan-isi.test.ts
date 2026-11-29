import { test } from "node:test";
import assert from "node:assert/strict";
import { cekKemiripanIsi, tingkatKemiripanIsi } from "./kemiripan-isi";
import { cocokkanBerkasBab1 } from "./cocok-bab1";

const banjir =
  "Kota Padang sering mengalami banjir saat curah hujan tinggi. Pemerintah membutuhkan peta daerah rawan banjir agar mitigasi bencana lebih tepat sasaran. Penelitian ini mengelompokkan kelurahan berdasarkan curah hujan, elevasi, dan jarak sungai menggunakan algoritma k-means sehingga diperoleh tingkat kerawanan banjir setiap kelurahan.";
const kopi =
  "Petani kopi arabika di Solok kesulitan mengenali penyakit tanaman sejak dini karena keterbatasan penyuluh pertanian. Sistem pakar dengan metode forward chaining dan certainty factor dapat membantu petani mendiagnosis penyakit kopi berdasarkan gejala daun, batang, dan buah.";
const gigi =
  "Masyarakat sering terlambat memeriksakan penyakit gigi dan mulut ke dokter. Aplikasi sistem pakar berbasis web membantu pengguna mengenali gejala awal karies, gingivitis, dan periodontitis sebelum berkonsultasi.";

const pembanding = [
  { id: "a", judul: "Pemetaan rawan banjir dengan K-Means", asal: "Repo", teks: banjir },
  { id: "b", judul: "Sistem pakar penyakit kopi", asal: "Repo", teks: kopi },
  { id: "c", judul: "Sistem pakar penyakit gigi", asal: "Repo", teks: gigi },
];

test("Bab 1 yang disalin terdeteksi tinggi dengan cuplikan kalimatnya", () => {
  const proposal = `Latar belakang. ${banjir} Penelitian ini juga membuat dashboard web untuk BPBD.`;
  const [teratas] = cekKemiripanIsi(proposal, pembanding);
  assert.equal(teratas.id, "a");
  assert.equal(teratas.tingkat, "TINGGI");
  assert.ok(teratas.tumpangTindih >= 50);
  assert.ok(teratas.cuplikan[0].includes("curah hujan"));
});

test("topik berbeda tanpa kalimat sama tidak muncul", () => {
  const proposal =
    "Toko roti di Bukittinggi masih mencatat penjualan secara manual di buku kas sehingga laporan harian sering terlambat. Aplikasi kasir berbasis web dengan payment gateway mempercepat transaksi dan rekap penjualan.";
  assert.deepEqual(cekKemiripanIsi(proposal, pembanding), []);
});

test("topik mirip dengan kalimat sendiri dinilai tanpa tumpang tindih", () => {
  const proposal =
    "Penyakit pada tanaman kopi arabika di Kabupaten Solok menurunkan panen petani. Diagnosis penyakit kopi dari gejala daun dan buah dapat dibantu sistem pakar menggunakan certainty factor.";
  const hasil = cekKemiripanIsi(proposal, pembanding);
  assert.equal(hasil[0].id, "b");
  assert.equal(hasil[0].tumpangTindih, 0);
  assert.ok(hasil[0].kemiripan >= 20);
});

test("ambang tingkat kemiripan isi", () => {
  assert.equal(tingkatKemiripanIsi(10, 20), "TINGGI");
  assert.equal(tingkatKemiripanIsi(65, 0), "TINGGI");
  assert.equal(tingkatKemiripanIsi(40, 0), "SEDANG");
  assert.equal(tingkatKemiripanIsi(25, 0), "RENDAH");
});

const kandidat = [
  { id: "1", judul: "Penerapan Algoritma K-Means untuk Pemetaan Daerah Rawan Banjir di Kota Padang", nomorBp: "20101152310045", nama: "Rina Aprilia" },
  { id: "2", judul: "Sistem Pakar Diagnosa Penyakit Kopi Arabika menggunakan Forward Chaining", nomorBp: "20101152310046", nama: "Budi Santoso" },
];

test("unggah massal mencocokkan NO BP, nama, lalu judul di halaman awal", () => {
  assert.deepEqual(cocokkanBerkasBab1("20101152310046_BAB1.pdf", "", kandidat), { id: "2", cara: "NO_BP" });
  assert.deepEqual(cocokkanBerkasBab1("Bab 1 - Rina_Aprilia.pdf", "", kandidat), { id: "1", cara: "NAMA" });
  assert.deepEqual(
    cocokkanBerkasBab1("skripsi.pdf", "SKRIPSI\nPENERAPAN ALGORITMA K-MEANS UNTUK PEMETAAN DAERAH RAWAN BANJIR DI KOTA PADANG\nOleh", kandidat),
    { id: "1", cara: "JUDUL" },
  );
  assert.equal(cocokkanBerkasBab1("bab1.pdf", "BAB I PENDAHULUAN 1.1 Latar Belakang", kandidat), null);
});
