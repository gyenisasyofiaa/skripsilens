/** Utilitas bersama untuk halaman daftar: pencarian, filter, urutan, dan pembagian halaman lewat URL. */

import type { HasilPakar } from "@/lib/pakar/bawaan";

export type ParamDaftar = Record<string, string | undefined>;

export const PILIHAN_PER_HALAMAN = [10, 20, 50] as const;

/** Ambil nilai string pertama dari searchParams Next.js. */
export function rapikanParam(sp: Record<string, string | string[] | undefined>): ParamDaftar {
  return Object.fromEntries(
    Object.entries(sp).map(([k, v]) => [k, (Array.isArray(v) ? v[0] : v)?.slice(0, 200) || undefined]),
  );
}

export function bacaHalaman(p: ParamDaftar) {
  const per = PILIHAN_PER_HALAMAN.find((n) => String(n) === p.per) ?? PILIHAN_PER_HALAMAN[0];
  const halaman = Math.max(1, Math.min(10_000, Number.parseInt(p.halaman ?? "1", 10) || 1));
  return { halaman, per, lewati: (halaman - 1) * per };
}

/** Pilih nilai dari daftar yang diizinkan; nilai lain dari URL diabaikan. */
export function pilihDari<T extends string>(nilai: string | undefined, izin: readonly T[], bawaan: T): T;
export function pilihDari<T extends string>(nilai: string | undefined, izin: readonly T[]): T | undefined;
export function pilihDari<T extends string>(nilai: string | undefined, izin: readonly T[], bawaan?: T) {
  return izin.includes(nilai as T) ? (nilai as T) : bawaan;
}

/** Tanggal dari input type="date" (YYYY-MM-DD), dibaca sebagai awal/akhir hari WIB. */
export function bacaTanggal(nilai: string | undefined, akhirHari = false) {
  if (!nilai || !/^\d{4}-\d{2}-\d{2}$/.test(nilai)) return undefined;
  const tanggal = new Date(`${nilai}T${akhirHari ? "23:59:59.999" : "00:00:00"}+07:00`);
  return Number.isNaN(tanggal.getTime()) ? undefined : tanggal;
}

export function buatHref(dasar: string, param: ParamDaftar, ubah: ParamDaftar = {}) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...param, ...ubah })) if (v) q.set(k, v);
  const s = q.toString();
  return s ? `${dasar}?${s}` : dasar;
}

/**
 * Filter rekomendasi akhir sistem pakar. Nilai gabungan PERLU_REVISI_DITOLAK dipakai kartu
 * "Perlu revisi / ditolak" di Beranda.
 */
export const FILTER_REKOMENDASI = {
  DITERIMA: { label: "Diterima", hasil: ["DITERIMA"] },
  PERLU_REVISI: { label: "Perlu revisi", hasil: ["PERLU_REVISI"] },
  DITOLAK: { label: "Ditolak", hasil: ["DITOLAK"] },
  PERLU_REVISI_DITOLAK: { label: "Perlu revisi atau ditolak", hasil: ["PERLU_REVISI", "DITOLAK"] },
} as const satisfies Record<string, { label: string; hasil: readonly HasilPakar[] }>;

/** Hasil pakar yang dicari dari parameter `rekomendasi`; undefined bila kosong atau tidak dikenal. */
export function bacaFilterRekomendasi(nilai: string | undefined): HasilPakar[] | undefined {
  const kunci = pilihDari(nilai, Object.keys(FILTER_REKOMENDASI) as (keyof typeof FILTER_REKOMENDASI)[]);
  return kunci ? [...FILTER_REKOMENDASI[kunci].hasil] : undefined;
}
