import "server-only";

import type { StateImpor } from "@/types/impor";

const MAKS_UKURAN = 5 * 1024 * 1024;

/** Baca file CSV dari form. Mengembalikan isi teks, atau StateImpor gagal beserta pesannya. */
export async function bacaBerkasCsv(data: FormData): Promise<string | StateImpor> {
  const berkas = data.get("berkas");
  if (!(berkas instanceof File) || berkas.size === 0) return { status: "gagal", pesan: "Pilih file CSV terlebih dahulu." };
  if (!berkas.name.toLowerCase().endsWith(".csv")) {
    return {
      status: "gagal",
      pesan: "Format harus CSV. Dari Excel, pilih File › Save As › CSV (Comma delimited atau UTF-8).",
    };
  }
  if (berkas.size > MAKS_UKURAN) return { status: "gagal", pesan: "Ukuran file maksimal 5 MB." };
  return berkas.text();
}
