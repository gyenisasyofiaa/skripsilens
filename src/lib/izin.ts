/**
 * Tabel hak akses per peran. Dipakai di server (untuk menolak aksi) dan di
 * client (untuk menyembunyikan menu/tombol). Pemeriksaan di server tetap yang utama.
 */
export type Peran = "ADMIN" | "KAPRODI";

export const LABEL_PERAN: Record<Peran, string> = {
  ADMIN: "Admin Prodi",
  KAPRODI: "Ketua Program Studi",
};

const IZIN = {
  "pengajuan:lihat": ["ADMIN", "KAPRODI"],
  "pengajuan:buat": ["ADMIN", "KAPRODI"],
  "pengajuan:ubah": ["ADMIN", "KAPRODI"],
  "pengajuan:hapus": ["ADMIN"],
  /** Keputusan resmi dan koreksi syarat hanya oleh Kaprodi. */
  "keputusan:tetapkan": ["KAPRODI"],
  "syarat:koreksi": ["KAPRODI"],
  "pengaturan:kelola": ["KAPRODI"],
  "data-akademik:kelola": ["ADMIN", "KAPRODI"],
  "judul:kelola": ["ADMIN", "KAPRODI"],
  "pengguna:kelola": ["ADMIN"],
  /** Basis aturan sistem pakar: semua boleh melihat dan menyimulasikan, hanya Kaprodi yang mengubah. */
  "aturan:lihat": ["ADMIN", "KAPRODI"],
  "aturan:kelola": ["KAPRODI"],
} as const satisfies Record<string, readonly Peran[]>;

export type Izin = keyof typeof IZIN;

export function punyaIzin(peran: Peran, izin: Izin) {
  return (IZIN[izin] as readonly Peran[]).includes(peran);
}

export const PESAN_AKSES_DITOLAK = "Akun Anda tidak memiliki akses untuk tindakan ini.";
