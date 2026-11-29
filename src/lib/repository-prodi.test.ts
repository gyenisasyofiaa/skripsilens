import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bacaJsonDataTables, bacaTabelHtml, cariAjaxDataTables } from "./repository-prodi";
import { susunRencanaSinkron } from "./sinkron-judul";

const html = readFileSync(new URL("./__fixtures__/repository-prodi.html", import.meta.url), "utf-8");

test("membaca semua baris tabel repository, melewati baris rincian abstrak", () => {
  const { baris, header } = bacaTabelHtml(html);
  assert.equal(header.length, 9);
  assert.equal(baris.length, 3);
  assert.deepEqual(baris[1], {
    judul: "KLASIFIKASI JURUSAN SISWA SMK NEGERI 2 PADANG MENGGUNAKAN ALGORITMA RANDOM FOREST",
    peminatan: "Data Sains",
    status: "Sudah Wisuda",
    nama: "YOHANDA RIYAL",
    nomorBp: "22101152630312",
    tahun: 2026,
  });
  assert.equal(baris[0].status, "Dalam Proses");
  assert.equal(baris[0].tahun, null);
  assert.equal(baris[2].peminatan, "Technopreneur");
  assert.equal(baris[2].nama, "BUDI & RIKA");
});

test("tanpa ajax di halaman statis; alamat ajax DataTables dikenali", () => {
  assert.equal(cariAjaxDataTables(html), null);
  assert.equal(cariAjaxDataTables(`$('#t').DataTable({ serverSide: true, ajax: "data_skripsi.php" })`), "data_skripsi.php");
  assert.equal(cariAjaxDataTables(`{"ajax": {"url": "/api/skripsi", "type": "POST"}}`), "/api/skripsi");
});

test("membaca data JSON DataTables berupa array dan objek", () => {
  const { header } = bacaTabelHtml(html);
  const dariArray = bacaJsonDataTables(
    { data: [["4", "221011", "ANI", "<b>PENERAPAN ALGORITMA K-MEANS UNTUK SEGMENTASI PELANGGAN</b>", "-", "-", "<span>DATA SAINS</span>", "Sudah Wisuda", "2025 Maret"]] },
    header,
  );
  assert.equal(dariArray[0].judul, "PENERAPAN ALGORITMA K-MEANS UNTUK SEGMENTASI PELANGGAN");
  assert.equal(dariArray[0].tahun, 2025);
  const dariObjek = bacaJsonDataTables(
    { data: [{ no_bp: "221012", nama_mahasiswa: "BUDI", judul_skripsi: "RANCANG BANGUN JARINGAN VLAN MENGGUNAKAN MIKROTIK", peminatan: "NETWORKING", status: "Dalam Proses" }] },
    header,
  );
  assert.equal(dariObjek[0].peminatan, "Networking");
  assert.equal(dariObjek[0].nomorBp, "221012");
});

test("rencana sinkron: tambah yang baru, perbarui yang berubah, tidak menghapus", () => {
  const { baris } = bacaTabelHtml(html);
  const lama = [
    // Judul sama dengan huruf berbeda: tidak dobel, status dan tahun diperbarui.
    { id: "a", judul: "Klasifikasi Jurusan Siswa SMK Negeri 2 Padang menggunakan Algoritma Random Forest", peminatan: "Data Sains", status: "Dalam Proses", nama: null, nomorBp: null, tahun: null },
    { id: "z", judul: "Judul lama yang tidak ada lagi di repository prodi", peminatan: "Sistem Cerdas", status: null, nama: null, nomorBp: null, tahun: null },
  ];
  const r = susunRencanaSinkron(baris, lama, ["Sistem Cerdas", "Data Sains", "Technopreneur"]);
  assert.equal(r.total, 3);
  assert.equal(r.baru.length, 2);
  assert.equal(r.ubah.length, 1);
  assert.equal(r.ubah[0].id, "a");
  assert.deepEqual(r.ubah[0].data, { status: "Sudah Wisuda", nama: "YOHANDA RIYAL", nomorBp: "22101152630312", tahun: 2026 });
  assert.deepEqual(r.perStatus, { "Dalam Proses": 2, "Sudah Wisuda": 1 });
  assert.equal(r.perPeminatan.Technopreneur, 1);
});
