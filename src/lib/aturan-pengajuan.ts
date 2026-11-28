/**
 * Aturan ubah/hapus pengajuan. Dipakai server action (penentu utama) dan halaman
 * (untuk menyembunyikan tombol yang tidak berlaku).
 */
type JenisKeputusan = "DISETUJUI" | "REVISI" | "DITOLAK";

/** Data identitas dikunci setelah pengajuan disetujui. */
export function bolehDiubah(keputusan: JenisKeputusan | null | undefined) {
  return keputusan !== "DISETUJUI";
}

/** Hapus hanya untuk salah input: belum ada keputusan sama sekali, termasuk di versi lama. */
export function bolehDihapus(p: { keputusan: unknown; riwayatVersi: unknown[] } | { keputusan: unknown; versiKe: number }) {
  if (p.keputusan) return false;
  return "versiKe" in p ? p.versiKe === 1 : p.riwayatVersi.length === 0;
}

/** Unggah revisi hanya bila keputusan terakhir Kaprodi adalah Revisi. */
export function bolehUnggahRevisi(keputusan: JenisKeputusan | null | undefined) {
  return keputusan === "REVISI";
}

export function labelVersi(versiKe: number) {
  return versiKe <= 1 ? "Pengajuan pertama" : `Revisi ke-${versiKe - 1}`;
}
