import type { HasilDuplikasi, HasilFormula } from "@/lib/rubrik-prodi";
import type { StatusRekomendasi } from "@/types/analisis";

/**
 * Rekomendasi akhir menggabungkan tiga penilaian yang berdiri sendiri:
 * 1. Sinkron judul–isi (skor Bab 1, disimpan di kolom `rekomendasi`),
 * 2. Formula judul,
 * 3. Duplikasi dengan judul terdahulu.
 * Setiap masalah punya alasan sendiri, sehingga judul duplikat tidak lagi
 * tampil sebagai "tidak sinkron" padahal isinya sinkron.
 */
export type StatusRekomendasiAkhir = "DITERIMA" | "PERLU_REVISI" | "DITOLAK";

export type JenisAlasan = "DUPLIKAT" | "ISI" | "FORMULA";

export type AlasanRekomendasi = {
  jenis: JenisAlasan;
  berat: "DITOLAK" | "REVISI";
  teks: string;
};

export type RekomendasiAkhir = { status: StatusRekomendasiAkhir; alasan: AlasanRekomendasi[] };

export const LABEL_JENIS_ALASAN: Record<JenisAlasan, string> = {
  DUPLIKAT: "Duplikasi",
  ISI: "Sinkron judul–isi",
  FORMULA: "Formula judul",
};

/** Label untuk hasil sinkron judul–isi saja (bukan rekomendasi akhir). */
export const LABEL_SINKRON: Record<StatusRekomendasi, { label: string; className: string }> = {
  DITERIMA: { label: "Sinkron", className: "text-green-800" },
  TIDAK_SINKRON: { label: "Kurang sinkron", className: "text-amber-800" },
  DITOLAK: { label: "Tidak sinkron", className: "text-red-800" },
};

export function tentukanRekomendasiAkhir({
  sinkron,
  adaLatarBelakang = true,
  formula,
  duplikasi,
}: {
  sinkron: StatusRekomendasi;
  adaLatarBelakang?: boolean;
  formula: HasilFormula;
  duplikasi: HasilDuplikasi[];
}): RekomendasiAkhir {
  const alasan: AlasanRekomendasi[] = [];

  const kembar = duplikasi.find((d) => d.identik);
  if (kembar) {
    alasan.push({ jenis: "DUPLIKAT", berat: "DITOLAK", teks: `Judul sudah pernah diteliti: “${kembar.judul}” (${kembar.asal}).` });
  }

  if (!adaLatarBelakang) {
    alasan.push({ jenis: "ISI", berat: "DITOLAK", teks: "Bagian 1.1 Latar Belakang tidak ditemukan di dokumen." });
  } else if (sinkron === "DITOLAK") {
    alasan.push({ jenis: "ISI", berat: "DITOLAK", teks: "Isi Bab 1 tidak sinkron dengan judul (skor di bawah 50)." });
  } else if (sinkron === "TIDAK_SINKRON") {
    alasan.push({ jenis: "ISI", berat: "REVISI", teks: "Sebagian subbab Bab 1 kurang sinkron dengan judul." });
  }

  if (!formula.lengkap) {
    const ada = formula.komponen.filter((k) => k.ada).length;
    alasan.push({ jenis: "FORMULA", berat: "REVISI", teks: `Formula judul belum lengkap (${ada}/4 komponen).` });
  }

  const status: StatusRekomendasiAkhir = alasan.some((a) => a.berat === "DITOLAK")
    ? "DITOLAK"
    : alasan.length
      ? "PERLU_REVISI"
      : "DITERIMA";
  return { status, alasan };
}
