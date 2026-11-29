import { normalisasiJudul } from "@/lib/rubrik-prodi";

export type KandidatJudul = { id: string; judul: string; nomorBp: string | null; nama: string | null };

export type CaraCocokBab1 = "PILIHAN" | "NO_BP" | "NAMA" | "JUDUL";

export type HasilCocokBab1 = { id: string; cara: Exclude<CaraCocokBab1, "PILIHAN"> } | null;

/** Balasan API unggah Bab 1 (satu berkas per permintaan). */
export type HasilUnggahBab1 =
  | { status: "tersimpan"; id: string; judul: string; cara: CaraCocokBab1; diganti: boolean }
  | { status: "gagal"; pesan: string };

const PANJANG_AWAL = 4000;
const MIN_PORSI_JUDUL = 0.85;

function kata(teks: string) {
  return normalisasiJudul(teks)
    .split(" ")
    .map((k) => k.replace(/^[.-]+|[.-]+$/g, ""))
    .filter((k) => k.length > 2);
}

function satuSaja(daftar: KandidatJudul[]) {
  return daftar.length === 1 ? daftar[0] : null;
}

/**
 * Cari judul terdahulu yang cocok untuk satu PDF Bab 1 dalam unggah massal, berurutan:
 * 1. NO BP yang tertulis di nama berkas (misal "20101152310045_Bab1.pdf").
 * 2. Nama mahasiswa yang semua katanya ada di nama berkas.
 * 3. Judul skripsi yang hampir seluruh katanya ada di halaman awal PDF (halaman judul/sampul).
 * Hanya diterima jika tepat satu judul yang cocok, supaya Bab 1 tidak tertukar.
 */
export function cocokkanBerkasBab1(namaFile: string, teks: string, kandidat: KandidatJudul[]): HasilCocokBab1 {
  const angkaBerkas = new Set(namaFile.match(/\d{6,}/g) ?? []);
  const lewatBp = satuSaja(kandidat.filter((k) => k.nomorBp && angkaBerkas.has(k.nomorBp.replace(/\D/g, ""))));
  if (lewatBp) return { id: lewatBp.id, cara: "NO_BP" };

  const kataBerkas = new Set(kata(namaFile.replace(/\.pdf$/i, "").replace(/[_]+/g, " ")));
  const lewatNama = satuSaja(
    kandidat.filter((k) => {
      const kataNama = k.nama ? kata(k.nama) : [];
      return kataNama.length >= 2 && kataNama.every((n) => kataBerkas.has(n));
    }),
  );
  if (lewatNama) return { id: lewatNama.id, cara: "NAMA" };

  const kataAwal = new Set(kata(teks.slice(0, PANJANG_AWAL)));
  const skor = kandidat
    .map((k) => {
      const kataJudul = [...new Set(kata(k.judul))];
      const ada = kataJudul.filter((j) => kataAwal.has(j)).length;
      return { k, porsi: kataJudul.length >= 4 ? ada / kataJudul.length : 0 };
    })
    .filter((s) => s.porsi >= MIN_PORSI_JUDUL)
    .sort((a, b) => b.porsi - a.porsi);
  // Diterima jika hanya satu yang lolos, atau yang teratas jelas lebih cocok dari yang kedua.
  if (skor.length === 1 || (skor.length > 1 && skor[0].porsi - skor[1].porsi >= 0.1)) return { id: skor[0].k.id, cara: "JUDUL" };
  return null;
}
