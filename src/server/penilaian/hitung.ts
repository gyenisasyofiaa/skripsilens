import type { StatusRekomendasi } from "@/generated/prisma/enums";

export const SKOR_MIN_DITERIMA = 75;
export const SKOR_MIN_TIDAK_DITOLAK = 50;
export const SKOR_MIN_PER_KRITERIA = 50;

export type KriteriaTerhitung = {
  kode: string;
  bobot: number;
  dinilai: boolean;
  skor: number | null;
};

export type HasilHitung<T extends KriteriaTerhitung> = {
  kriteria: (T & { bobotEfektif: number })[];
  skorTotal: number;
  rekomendasi: StatusRekomendasi;
};

/**
 * Bobot kriteria yang tidak dinilai dibagikan ke kriteria lain secara proporsional,
 * sehingga total bobot efektif selalu 100.
 */
export function hitungHasil<T extends KriteriaTerhitung>(daftar: T[]): HasilHitung<T> {
  const dinilai = daftar.filter((k) => k.dinilai && k.skor !== null);
  const totalBobot = dinilai.reduce((jumlah, k) => jumlah + k.bobot, 0);

  const kriteria = daftar.map((k) => ({
    ...k,
    bobotEfektif:
      k.dinilai && k.skor !== null && totalBobot > 0
        ? Math.round(((k.bobot * 100) / totalBobot) * 100) / 100
        : 0,
  }));

  if (totalBobot === 0) {
    return { kriteria, skorTotal: 0, rekomendasi: "DITOLAK" };
  }

  const skorTotal = Math.round(
    dinilai.reduce((jumlah, k) => jumlah + (k.skor as number) * k.bobot, 0) / totalBobot,
  );
  const adaDiBawahMinimum = dinilai.some((k) => (k.skor as number) < SKOR_MIN_PER_KRITERIA);

  let rekomendasi: StatusRekomendasi;
  if (skorTotal < SKOR_MIN_TIDAK_DITOLAK) {
    rekomendasi = "DITOLAK";
  } else if (skorTotal >= SKOR_MIN_DITERIMA && !adaDiBawahMinimum) {
    rekomendasi = "DITERIMA";
  } else {
    rekomendasi = "TIDAK_SINKRON";
  }

  return { kriteria, skorTotal, rekomendasi };
}
