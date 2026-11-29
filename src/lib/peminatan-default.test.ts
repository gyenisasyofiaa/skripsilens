import { test } from "node:test";
import assert from "node:assert/strict";
import { PEMINATAN_DEFAULT } from "./peminatan-default";
import { normalisasiJudul, tentukanPeminatan } from "./rubrik-prodi";

test("kata kunci tidak ada yang dipakai di dua peminatan", () => {
  const semua = PEMINATAN_DEFAULT.flatMap((p) => p.kataKunci.map(normalisasiJudul));
  const ganda = semua.filter((k, i) => semua.indexOf(k) !== i);
  assert.deepEqual(ganda, []);
});

const kasus: [string, string][] = [
  ["Perancangan Aplikasi Kasir Berbasis Web dengan Payment Gateway Midtrans pada Toko Roti Sejahtera", "Technopreneur"],
  ["Pengembangan Platform E-Commerce untuk Pemasaran Digital Produk Kerajinan Kota Padang", "Technopreneur"],
  ["Implementasi Load Balancing dan Failover menggunakan Mikrotik pada Jaringan Komputer SMK Negeri 1 Padang", "Networking"],
  ["Rancang Bangun Monitoring Suhu Ruang Server Berbasis Internet of Things menggunakan ESP32 dan MQTT", "Networking"],
  ["Pengembangan Chatbot Layanan Akademik menggunakan Retrieval Augmented Generation", "Artificial Intelligence"],
  ["Deteksi Objek Kendaraan menggunakan Transfer Learning MobileNet pada Citra CCTV", "Artificial Intelligence"],
  ["Implementasi Metode Forward Chaining dan Certainty Factor pada Sistem Pakar Penyakit Gigi", "Sistem Cerdas"],
  ["Klasifikasi Kelulusan Mahasiswa menggunakan Algoritma C4.5", "Data Sains"],
];

for (const [judul, harapan] of kasus) {
  test(`peminatan "${judul}" = ${harapan}`, () => {
    assert.equal(tentukanPeminatan(judul, null, PEMINATAN_DEFAULT).terpilih, harapan);
  });
}

// Kata kunci pendek harus cocok sebagai kata utuh, bukan potongan kata lain.
const kataUtuh: [string, string, string | null][] = [
  ["gan", "Sistem Informasi Data Pengangguran Terbuka Kota Padang", null],
  ["rag", "Sistem Informasi Inventaris Barang Gudang Ragam Jaya", null],
  ["qos", "Sistem Informasi Pemesanan Kosmetik Qosmetika Berbasis Web", null],
  ["ocr", "Aplikasi Pengelolaan Data Procrastination Mahasiswa", null],
  ["seo", "Analisis Kepuasan Seorang Pelanggan terhadap Layanan Kantor Pos", null],
  ["erp", "Sistem Informasi Perpustakaan Daerah Kabupaten Agam", null],
  ["iot", "Aplikasi Pencatatan Keuangan Patriot Muda", null],
  ["saw", "Sistem Informasi Pengelolaan Hasil Panen Sawah dan Sawit", null],
  ["gan", "Pembangkitan Citra Wajah Sintetis menggunakan GAN", "Artificial Intelligence"],
  ["rag", "Chatbot Layanan Akademik Berbasis RAG", "Artificial Intelligence"],
  ["qos", "Analisis QoS Jaringan Hotspot Kampus", "Networking"],
  ["ocr", "Pembacaan Plat Nomor Kendaraan menggunakan OCR", "Artificial Intelligence"],
  ["seo", "Optimasi SEO Website Toko Kerajinan", "Technopreneur"],
  ["erp", "Implementasi ERP pada Perusahaan Distributor", "Technopreneur"],
  ["iot", "Monitoring Kelembapan Tanah Berbasis IoT", "Networking"],
  ["saw", "Pemilihan Karyawan Terbaik menggunakan Metode SAW", "Data Sains"],
];

for (const [kunci, judul, harapan] of kataUtuh) {
  test(`"${kunci}" sebagai kata utuh: "${judul}" -> ${harapan ?? "tidak terdeteksi"}`, () => {
    assert.equal(tentukanPeminatan(judul, null, PEMINATAN_DEFAULT).terpilih, harapan);
  });
}
