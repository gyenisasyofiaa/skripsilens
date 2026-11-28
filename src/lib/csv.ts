/**
 * Parser CSV sederhana: mendukung tanda kutip, baris baru di dalam kutipan, dan
 * pemisah koma atau titik koma (Excel berbahasa Indonesia menyimpan CSV dengan ";").
 */
export function parseCsv(teks: string): string[][] {
  const isi = teks.replace(/^﻿/, "");
  const barisPertama = isi.split(/\r?\n/, 1)[0] ?? "";
  const pemisah = (barisPertama.match(/;/g)?.length ?? 0) > (barisPertama.match(/,/g)?.length ?? 0) ? ";" : ",";

  const hasil: string[][] = [];
  let baris: string[] = [];
  let sel = "";
  let dalamKutip = false;

  for (let i = 0; i < isi.length; i++) {
    const c = isi[i];
    if (dalamKutip) {
      if (c === '"' && isi[i + 1] === '"') {
        sel += '"';
        i++;
      } else if (c === '"') {
        dalamKutip = false;
      } else {
        sel += c;
      }
    } else if (c === '"') {
      dalamKutip = true;
    } else if (c === pemisah) {
      baris.push(sel.trim());
      sel = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && isi[i + 1] === "\n") i++;
      baris.push(sel.trim());
      if (baris.some((s) => s !== "")) hasil.push(baris);
      baris = [];
      sel = "";
    } else {
      sel += c;
    }
  }
  baris.push(sel.trim());
  if (baris.some((s) => s !== "")) hasil.push(baris);
  return hasil;
}

export const normalisasiKolom = (nama: string) =>
  nama.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

/** Mengubah baris CSV menjadi objek berdasarkan header (nama kolom dinormalisasi ke snake_case). */
export function csvKeObjek(teks: string) {
  const [header, ...isi] = parseCsv(teks);
  if (!header) return { kolom: [] as string[], baris: [] as Record<string, string>[] };
  const kolom = header.map(normalisasiKolom);
  return {
    kolom,
    baris: isi.map((sel) => Object.fromEntries(kolom.map((k, i) => [k, sel[i] ?? ""]))),
  };
}

const YA = new Set(["ya", "y", "yes", "true", "1", "lulus", "sudah", "ada", "l"]);
export const keBoolean = (nilai: string | undefined) => YA.has((nilai ?? "").trim().toLowerCase());

export type BarisAkademik = {
  nomorBp: string;
  nama: string | null;
  sksTotal: number;
  sksPeminatan: number;
  lulusKp: boolean;
  krsSkripsi: boolean;
  mataKuliahLulus: string[];
};

export const KOLOM_AKADEMIK = [
  "nomor_bp",
  "nama",
  "sks_total",
  "sks_peminatan",
  "lulus_kp",
  "krs_skripsi",
  "mk_lulus",
] as const;

/** Memvalidasi isi CSV data akademik. Baris yang salah dilaporkan, bukan diam-diam dilewati. */
export function bacaDataAkademik(teks: string) {
  const { kolom, baris } = csvKeObjek(teks);
  const wajib = ["nomor_bp", "sks_total", "sks_peminatan", "lulus_kp", "krs_skripsi", "mk_lulus"];
  const hilang = wajib.filter((k) => !kolom.includes(k));
  if (hilang.length > 0) {
    return { data: [] as BarisAkademik[], galat: [`Kolom wajib tidak ditemukan: ${hilang.join(", ")}.`] };
  }

  const data: BarisAkademik[] = [];
  const galat: string[] = [];
  const terlihat = new Set<string>();

  baris.forEach((b, i) => {
    const nomor = i + 2;
    const nomorBp = b.nomor_bp.replace(/\s+/g, "");
    const sksTotal = Number(b.sks_total);
    const sksPeminatan = Number(b.sks_peminatan);

    if (!/^\d{5,15}$/.test(nomorBp)) return void galat.push(`Baris ${nomor}: Nomor BP "${b.nomor_bp}" tidak valid.`);
    if (!Number.isInteger(sksTotal) || sksTotal < 0)
      return void galat.push(`Baris ${nomor}: sks_total harus bilangan bulat.`);
    if (!Number.isInteger(sksPeminatan) || sksPeminatan < 0)
      return void galat.push(`Baris ${nomor}: sks_peminatan harus bilangan bulat.`);
    if (terlihat.has(nomorBp)) return void galat.push(`Baris ${nomor}: Nomor BP ${nomorBp} muncul dua kali.`);
    terlihat.add(nomorBp);

    data.push({
      nomorBp,
      nama: b.nama?.trim() || null,
      sksTotal,
      sksPeminatan,
      lulusKp: keBoolean(b.lulus_kp),
      krsSkripsi: keBoolean(b.krs_skripsi),
      mataKuliahLulus: b.mk_lulus
        .split("|")
        .map((m) => m.trim())
        .filter(Boolean),
    });
  });

  return { data, galat };
}
