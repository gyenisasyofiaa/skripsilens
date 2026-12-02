import "server-only";

type Entri = { sidik: string; data: unknown };

const simpanan = new Map<string, Entri>();

/**
 * Menyimpan hasil `muat` di memori server dan hanya memuat ulang bila `ambilSidik` berubah.
 *
 * Dipakai untuk tabel besar yang jarang berubah (misal 4.000+ judul terdahulu): daripada menarik
 * semua baris lewat jaringan di setiap permintaan, database cukup mengirim satu sidik kecil.
 * Karena sidik dihitung dari isi tabel, perubahan dari mana pun (halaman, API, maupun skrip
 * seperti `judul:sinkron`) langsung terdeteksi tanpa perlu menghapus simpanan secara manual.
 */
export async function muatDenganSidik<T>(
  kunci: string,
  ambilSidik: () => Promise<string>,
  muat: () => Promise<T>,
): Promise<T> {
  const sidik = await ambilSidik();
  const ada = simpanan.get(kunci);
  if (ada && ada.sidik === sidik) return ada.data as T;

  const data = await muat();
  simpanan.set(kunci, { sidik, data });
  return data;
}
