/**
 * Tabel hak akses. SkripsiLens hanya dipakai oleh satu peran, Ketua Program Studi, jadi semua izin
 * dimiliki Kaprodi. Tabel ini tetap dipakai agar setiap aksi di server memeriksa sesi dan izinnya.
 */
export type Peran = "KAPRODI";

export const LABEL_PERAN: Record<Peran, string> = {
  KAPRODI: "Ketua Program Studi",
};

const IZIN = {
  "pengajuan:lihat": ["KAPRODI"],
  "pengajuan:buat": ["KAPRODI"],
  "pengajuan:ubah": ["KAPRODI"],
  "pengajuan:hapus": ["KAPRODI"],
  "keputusan:tetapkan": ["KAPRODI"],
  "syarat:koreksi": ["KAPRODI"],
  "pengaturan:kelola": ["KAPRODI"],
  "data-akademik:kelola": ["KAPRODI"],
  "judul:kelola": ["KAPRODI"],
  "aturan:lihat": ["KAPRODI"],
  "aturan:kelola": ["KAPRODI"],
} as const satisfies Record<string, readonly Peran[]>;

export type Izin = keyof typeof IZIN;

export function punyaIzin(peran: Peran, izin: Izin) {
  return (IZIN[izin] as readonly Peran[]).includes(peran);
}

export const PESAN_AKSES_DITOLAK = "Akun Anda tidak memiliki akses untuk tindakan ini.";
