import "server-only";
import type { KodeBagian } from "@/generated/prisma/enums";
import { LABEL_BAGIAN, type Kriteria } from "@/lib/kriteria";
import { normalisasiJudul } from "@/lib/rubrik-prodi";
import type { HasilPenilaianModel, PenilaianKriteria } from "./claude";

export const MODEL_DEMO = "demo-heuristik";

const STOPWORDS = new Set(
  "dan atau di ke dari pada untuk dengan yang dalam terhadap sebagai berbasis menggunakan metode algoritma studi kasus berdasarkan oleh serta antara sistem".split(
    " ",
  ),
);

function kataPenting(judul: string) {
  return [...new Set(normalisasiJudul(judul).split(" ").filter((t) => t.length > 2 && !STOPWORDS.has(t)))];
}

function kalimat(teks: string) {
  return teks
    .split(/(?<=[.!?])\s+/)
    .map((k) => k.trim())
    .filter((k) => k.length >= 20 && k.length <= 400);
}

/**
 * Penilaian tiruan tanpa AI untuk demo saat ANTHROPIC_API_KEY belum diatur.
 * Skor = proporsi kata penting judul yang muncul di bagian yang dinilai.
 * Hasilnya kasar dan hanya untuk mencoba alur aplikasi.
 */
export function nilaiDemo(
  judul: string,
  bagian: { kode: KodeBagian; isi: string }[],
  kriteriaDinilai: Kriteria[],
): HasilPenilaianModel {
  const kata = kataPenting(judul);
  const isiBagian = new Map(bagian.map((b) => [b.kode, b.isi]));

  const penilaian = kriteriaDinilai.map((k): PenilaianKriteria => {
    const teks = k.butuh.map((kode) => isiBagian.get(kode) ?? "").join(" ");
    const normal = normalisasiJudul(teks);
    const muncul = kata.filter((t) => normal.includes(t));
    const hilang = kata.filter((t) => !normal.includes(t));
    const rasio = kata.length > 0 ? muncul.length / kata.length : 0;
    const skor = Math.round(30 + 70 * rasio);

    const kutipan = kalimat(teks)
      .map((s) => ({ s, n: muncul.filter((t) => normalisasiJudul(s).includes(t)).length }))
      .filter((x) => x.n > 0)
      .sort((a, b) => b.n - a.n)
      .slice(0, 2)
      .map((x) => x.s);

    const bagianLabel = k.butuh.map((b) => LABEL_BAGIAN[b]).join(" dan ");
    const saran =
      hilang.length === 0
        ? `Semua kata kunci judul sudah muncul di ${bagianLabel}. Pertahankan konsistensinya.`
        : `Kata kunci judul berikut belum muncul di ${bagianLabel}: ${hilang.slice(0, 5).join(", ")}. Pastikan ${bagianLabel} membahasnya.`;

    return { kode: k.kode, skor, kutipan, saran };
  });

  return { penilaian, modelVersi: MODEL_DEMO };
}
