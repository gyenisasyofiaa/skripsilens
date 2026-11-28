/**
 * Pengubah fakta: mengubah hasil modul NLP (skor sinkron, text similarity, formula judul,
 * deteksi peminatan) dan checklist syarat akademik menjadi fakta dasar F1–F13 yang
 * bernilai benar/salah. Fungsi di sini murni (tanpa database) sehingga mudah diuji.
 */
import type { AmbangDuplikasi, HasilDuplikasi, HasilFormula } from "@/lib/rubrik-prodi";
import { PARAMETER_BAWAAN, type ParameterFakta } from "./bawaan";

export type FaktaDasar = {
  kode: string;
  benar: boolean;
  /** Nilai asli yang membuat fakta benar/salah, misal "skor 82 ≥ 75". */
  nilai: string;
};

/** Ambang aktif dari parameter fakta F1, F2, F4, F8. */
export type ParameterAktif = {
  ambangIdentikPersen: number;
  ambangSangatMiripPersen: number;
  ambangMetodeSamaPersen: number;
  minSkorSinkron: number;
  batasSkorTidakSinkron: number;
};

export const PARAMETER_AKTIF_BAWAAN: ParameterAktif = {
  ambangIdentikPersen: PARAMETER_BAWAAN.F1.ambangPersen,
  ambangSangatMiripPersen: PARAMETER_BAWAAN.F2.ambangPersen,
  ambangMetodeSamaPersen: PARAMETER_BAWAAN.F2.ambangMetodeSamaPersen,
  minSkorSinkron: PARAMETER_BAWAAN.F4.minSkor,
  batasSkorTidakSinkron: PARAMETER_BAWAAN.F8.batasSkor,
};

function angka(nilai: unknown, cadangan: number) {
  return typeof nilai === "number" && Number.isFinite(nilai) ? nilai : cadangan;
}

/** Membaca parameter dari kolom `parameter` fakta F1, F2, F4, F8 (nilai yang hilang memakai bawaan). */
export function bacaParameter(parameterPerKode: Record<string, ParameterFakta | undefined>): ParameterAktif {
  const b = PARAMETER_AKTIF_BAWAAN;
  return {
    ambangIdentikPersen: angka(parameterPerKode.F1?.ambangPersen, b.ambangIdentikPersen),
    ambangSangatMiripPersen: angka(parameterPerKode.F2?.ambangPersen, b.ambangSangatMiripPersen),
    ambangMetodeSamaPersen: angka(parameterPerKode.F2?.ambangMetodeSamaPersen, b.ambangMetodeSamaPersen),
    minSkorSinkron: angka(parameterPerKode.F4?.minSkor, b.minSkorSinkron),
    batasSkorTidakSinkron: angka(parameterPerKode.F8?.batasSkor, b.batasSkorTidakSinkron),
  };
}

export function keAmbangDuplikasi(p: ParameterAktif): AmbangDuplikasi {
  return {
    identik: p.ambangIdentikPersen / 100,
    sangatMirip: p.ambangSangatMiripPersen / 100,
    sangatMiripMetodeSama: p.ambangMetodeSamaPersen / 100,
  };
}

/** Deskripsi fakta dasar beserta ambang aktifnya, untuk ditampilkan di menu Basis Aturan dan jejak penalaran. */
export function deskripsiDenganAmbang(kode: string, deskripsi: string, p: ParameterAktif) {
  switch (kode) {
    case "F1":
      return `${deskripsi} (kemiripan ≥ ${p.ambangIdentikPersen}%, atau metode dan objek sama)`;
    case "F2":
      return `${deskripsi} (kemiripan ≥ ${p.ambangSangatMiripPersen}%, atau ≥ ${p.ambangMetodeSamaPersen}% dengan metode sama)`;
    case "F4":
      return `${deskripsi} (skor ≥ ${p.minSkorSinkron})`;
    case "F5":
      return `${deskripsi} (skor ${p.batasSkorTidakSinkron}–${p.minSkorSinkron - 1})`;
    case "F8":
      return `${deskripsi} (skor < ${p.batasSkorTidakSinkron})`;
    default:
      return deskripsi;
  }
}

/** Galat validasi parameter, atau null bila valid. */
export function validasiParameter(p: ParameterAktif): string | null {
  const persen = [p.ambangIdentikPersen, p.ambangSangatMiripPersen, p.ambangMetodeSamaPersen];
  if (persen.some((n) => !Number.isInteger(n) || n < 1 || n > 100)) return "Ambang kemiripan harus bilangan bulat 1–100.";
  if (p.ambangSangatMiripPersen >= p.ambangIdentikPersen) return "Ambang sangat mirip (F2) harus lebih kecil dari ambang identik (F1).";
  if (p.ambangMetodeSamaPersen > p.ambangSangatMiripPersen) return "Ambang metode sama (F2) tidak boleh melebihi ambang sangat mirip.";
  const skor = [p.minSkorSinkron, p.batasSkorTidakSinkron];
  if (skor.some((n) => !Number.isInteger(n) || n < 1 || n > 100)) return "Ambang skor harus bilangan bulat 1–100.";
  if (p.batasSkorTidakSinkron >= p.minSkorSinkron) return "Batas skor rendah (F8) harus lebih kecil dari skor minimal tinggi (F4).";
  return null;
}

export type DataUntukFakta = {
  /** Skor total sinkron judul–isi (0–100). */
  skorTotal: number;
  adaLatarBelakang: boolean;
  formula: HasilFormula;
  /** Peminatan hasil deteksi, null bila tidak cocok dengan peminatan mana pun. */
  peminatan: string | null;
  /** Hasil cek duplikasi yang dihitung dengan ambang dari parameter yang sama. */
  duplikasi: HasilDuplikasi[];
  syarat: {
    /** false bila belum ada periode syarat yang aktif. */
    adaPengaturan: boolean;
    lengkap: boolean;
    jumlahButir: number;
    jumlahBelum: number;
  };
};

/** Mengubah hasil modul NLP dan checklist syarat menjadi fakta dasar F1–F13. */
export function bentukFaktaDasar(d: DataUntukFakta, p: ParameterAktif): FaktaDasar[] {
  const identik = d.duplikasi.find((x) => x.identik);
  const sangatMirip = d.duplikasi.find((x) => !x.identik && x.tingkat === "SANGAT_MIRIP");
  const jumlahKomponen = d.formula.komponen.filter((k) => k.ada).length;
  const skor = d.skorTotal;

  const nilaiIdentik = identik
    ? `${identik.kemiripan}% dengan “${identik.judul}”${identik.metodeBersama.length && identik.objekSama ? " (metode dan objek sama)" : ""}`
    : "tidak ada judul identik";
  const nilaiMirip = sangatMirip ? `${sangatMirip.kemiripan}% dengan “${sangatMirip.judul}”` : "tidak ada judul sangat mirip";
  const nilaiFormula = `${jumlahKomponen}/4 komponen`;
  const nilaiSyarat = !d.syarat.adaPengaturan
    ? "belum ada periode syarat aktif"
    : d.syarat.lengkap
      ? `${d.syarat.jumlahButir}/${d.syarat.jumlahButir} butir terpenuhi`
      : `${d.syarat.jumlahBelum} dari ${d.syarat.jumlahButir} butir belum terpenuhi`;
  const nilaiPeminatan = d.peminatan ?? "tidak cocok dengan peminatan mana pun";

  const f4 = skor >= p.minSkorSinkron;
  const f8 = skor < p.batasSkorTidakSinkron;
  const syaratTerpenuhi = d.syarat.adaPengaturan && d.syarat.lengkap;

  return [
    { kode: "F1", benar: Boolean(identik), nilai: nilaiIdentik },
    { kode: "F2", benar: Boolean(sangatMirip), nilai: nilaiMirip },
    { kode: "F3", benar: d.formula.lengkap, nilai: nilaiFormula },
    { kode: "F4", benar: f4, nilai: `skor ${skor}` },
    { kode: "F5", benar: !f4 && !f8, nilai: `skor ${skor}` },
    { kode: "F6", benar: d.peminatan !== null, nilai: nilaiPeminatan },
    { kode: "F7", benar: syaratTerpenuhi, nilai: nilaiSyarat },
    { kode: "F8", benar: f8, nilai: `skor ${skor}` },
    { kode: "F9", benar: !d.adaLatarBelakang, nilai: d.adaLatarBelakang ? "Latar Belakang ditemukan" : "Latar Belakang tidak ditemukan" },
    { kode: "F10", benar: !d.formula.lengkap, nilai: nilaiFormula },
    { kode: "F11", benar: !identik && !sangatMirip, nilai: identik ? nilaiIdentik : sangatMirip ? nilaiMirip : "tidak ada judul identik atau sangat mirip" },
    { kode: "F12", benar: d.peminatan === null, nilai: nilaiPeminatan },
    { kode: "F13", benar: !syaratTerpenuhi, nilai: nilaiSyarat },
  ];
}
