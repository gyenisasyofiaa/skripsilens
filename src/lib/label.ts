import type { StatusKeputusan } from "@/types/analisis";

export const LABEL_STATUS_ANALISIS: Record<"MENUNGGU" | "DIPROSES" | "SELESAI" | "GAGAL", { label: string; className: string }> = {
  MENUNGGU: { label: "Menunggu analisis", className: "bg-neutral-100 text-neutral-700" },
  DIPROSES: { label: "Sedang dianalisis", className: "bg-blue-100 text-blue-800" },
  SELESAI: { label: "Analisis selesai", className: "bg-green-100 text-green-800" },
  GAGAL: { label: "Analisis gagal", className: "bg-red-100 text-red-800" },
};

export const LABEL_KEPUTUSAN: Record<StatusKeputusan, { label: string; className: string }> = {
  MENUNGGU: { label: "Belum diputuskan", className: "text-neutral-600" },
  DISETUJUI: { label: "Disetujui", className: "font-semibold text-green-800" },
  REVISI: { label: "Revisi", className: "font-semibold text-amber-800" },
  DITOLAK: { label: "Ditolak", className: "font-semibold text-red-800" },
};

export const LABEL_REKOMENDASI_AKHIR = {
  DITERIMA: "Diterima",
  PERLU_REVISI: "Perlu revisi",
  DITOLAK: "Ditolak",
} as const;

export const formatTanggalPendek = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeZone: "Asia/Jakarta",
});

export const formatTanggalWaktu = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});
