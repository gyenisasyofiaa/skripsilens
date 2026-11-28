import type { HasilPakar } from "@/lib/pakar/bawaan";
import type { StatusRekomendasi } from "@/types/analisis";

/**
 * Rekomendasi akhir kini ditarik oleh sistem pakar forward chaining (src/lib/pakar, src/server/pakar).
 * Kolom `rekomendasi` di tabel pengajuan tetap menyimpan hasil modul NLP sinkron judul–isi saja.
 */
export type StatusRekomendasiAkhir = HasilPakar;

/** Label untuk hasil sinkron judul–isi saja (bukan rekomendasi akhir). */
export const LABEL_SINKRON: Record<StatusRekomendasi, { label: string; className: string }> = {
  DITERIMA: { label: "Sinkron", className: "text-green-800" },
  TIDAK_SINKRON: { label: "Kurang sinkron", className: "text-amber-800" },
  DITOLAK: { label: "Tidak sinkron", className: "text-red-800" },
};
