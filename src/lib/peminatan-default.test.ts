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
