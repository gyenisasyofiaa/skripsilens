import { test } from "node:test";
import assert from "node:assert/strict";
import { buatBarisSementara, keCsvAkademik, pilihMahasiswa, tanpaSkenario, tentukanSkenario } from "./akademik-sementara";
import { bacaDataAkademik } from "./csv";

const syarat = { minSksTotal: 130, minSksPeminatan: 15, mataKuliahWajib: ["Metodologi Penelitian", "Kerja Praktek"] };

const lolos = (b: ReturnType<typeof buatBarisSementara>) =>
  b.sksTotal >= syarat.minSksTotal &&
  b.sksPeminatan >= syarat.minSksPeminatan &&
  b.lulusKp &&
  b.krsSkripsi &&
  syarat.mataKuliahWajib.every((m) => b.mataKuliahLulus.includes(m));

test("hanya mahasiswa Dalam Proses dengan NO BP valid, tanpa duplikat", () => {
  const hasil = pilihMahasiswa([
    { nomorBp: "21 01027", nama: null, status: "Dalam Proses" },
    { nomorBp: "2101027", nama: "Dimas", status: "dalam proses" },
    { nomorBp: "abc", nama: "X", status: "Dalam Proses" },
    { nomorBp: "1901001", nama: "Lulus", status: "Sudah Wisuda" },
    { nomorBp: null, nama: "Tanpa BP", status: "Dalam Proses" },
  ]);
  assert.deepEqual(hasil, [{ nomorBp: "2101027", nama: "Dimas" }]);
  assert.equal(pilihMahasiswa([{ nomorBp: "1901001", nama: "L", status: "Sudah Wisuda" }], { semuaStatus: true }).length, 1);
});

test("nilai tetap sama untuk NO BP yang sama dan skenario sesuai hasil syarat", () => {
  const nomor = Array.from({ length: 500 }, (_, i) => String(2000000 + i * 7));
  const baris = nomor.map((n) => buatBarisSementara({ nomorBp: n, nama: null }, syarat));
  assert.deepEqual(baris, nomor.map((n) => buatBarisSementara({ nomorBp: n, nama: null }, syarat)));

  for (const b of baris) assert.equal(lolos(b), b.skenario === null, `${b.nomorBp} ${b.skenario}`);
  const gagal = baris.filter((b) => b.skenario).length;
  assert.ok(gagal > 50 && gagal < 150, `porsi gagal ${gagal}/500`);
  assert.equal(new Set(baris.map((b) => b.skenario).filter(Boolean)).size, 5);
});

test("persen gagal 0 membuat semua lolos", () => {
  assert.ok(["1", "22", "333", "4444444"].every((n) => tentukanSkenario(n, 0) === null));
});

test("CSV hasil bisa dibaca ulang oleh impor Data Akademik", () => {
  const baris = [
    buatBarisSementara({ nomorBp: "2101027", nama: 'Rina "Ani", S' }, syarat),
    buatBarisSementara({ nomorBp: "2101011", nama: null }, syarat),
  ];
  const { data, galat } = bacaDataAkademik(keCsvAkademik(baris));
  assert.deepEqual(galat, []);
  assert.deepEqual(
    data,
    baris.map(tanpaSkenario),
  );
});
