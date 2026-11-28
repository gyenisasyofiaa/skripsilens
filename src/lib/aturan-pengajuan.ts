/**
 * Aturan pengajuan (ubah, hapus, revisi) yang dipakai server action/API (penentu utama)
 * dan halaman (untuk menyembunyikan tombol yang tidak berlaku).
 *
 * Istilah: satu "pengajuan" (model Ajuan) berisi 1–3 "judul" (model Pengajuan) per putaran.
 */
export type JenisKeputusan = "DISETUJUI" | "REVISI" | "DITOLAK";

export const MAKS_PENGAJUAN_DEFAULT = 3;
export const MAKS_JUDUL_DEFAULT = 3;

/**
 * Status gabungan satu putaran dari keputusan tiap judulnya:
 * ada yang disetujui → DISETUJUI; ada yang direvisi → REVISI;
 * semua ditolak → DITOLAK; selain itu masih menunggu (null).
 */
export function hitungStatusAjuan(keputusanJudul: (JenisKeputusan | null | undefined)[]): JenisKeputusan | null {
  if (keputusanJudul.includes("DISETUJUI")) return "DISETUJUI";
  if (keputusanJudul.includes("REVISI")) return "REVISI";
  if (keputusanJudul.length > 0 && keputusanJudul.every((k) => k === "DITOLAK")) return "DITOLAK";
  return null;
}

/** Data identitas dikunci setelah salah satu judul disetujui. */
export function bolehDiubah(status: JenisKeputusan | null | undefined) {
  return status !== "DISETUJUI";
}

/** Hapus hanya untuk salah input: belum ada keputusan sama sekali di judul mana pun, termasuk putaran lama. */
export function bolehDihapus(adaKeputusan: boolean) {
  return !adaKeputusan;
}

/**
 * Pengajuan berikutnya boleh diunggah bila status pengajuan Revisi, atau semua judul Ditolak
 * (mahasiswa mengajukan judul baru), selama batas jumlah pengajuan belum tercapai.
 */
export function bolehUnggahRevisi(status: JenisKeputusan | null | undefined, putaranKe: number, maks = MAKS_PENGAJUAN_DEFAULT) {
  return (status === "REVISI" || status === "DITOLAK") && putaranKe < maks;
}

export function labelPutaran(putaranKe: number) {
  return putaranKe <= 1 ? "Pengajuan pertama" : `Revisi ke-${putaranKe - 1}`;
}
