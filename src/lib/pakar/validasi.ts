/**
 * Validasi basis aturan yang diubah Kaprodi di menu Basis Aturan.
 * - validasiAturan: galat yang membuat satu aturan tidak boleh disimpan.
 * - periksaBasis: peringatan untuk seluruh basis aturan (boleh disimpan, tetapi perlu diperhatikan).
 */
import type { JenisFakta } from "./bawaan";

export type FaktaValidasi = { kode: string; jenis: JenisFakta };
export type AturanValidasi = { id?: string; kode: string; urutan: number; premis: string[]; konsekuen: string; aktif: boolean; penjelasan: string };

export const POLA_KODE_ATURAN = /^R[1-9]\d{0,2}$/;
export const POLA_KODE_ANTARA = /^H[1-9]\d{0,2}$/;

export function validasiAturan(
  a: AturanValidasi,
  semuaAturan: AturanValidasi[],
  fakta: FaktaValidasi[],
): Record<string, string> {
  const galat: Record<string, string> = {};
  const perKode = new Map(fakta.map((f) => [f.kode, f]));

  if (!POLA_KODE_ATURAN.test(a.kode)) galat.kode = "Kode aturan berformat R diikuti angka, misal R18 (R0 dipakai sistem).";
  else if (semuaAturan.some((x) => x.kode === a.kode && x.id !== a.id)) galat.kode = `Kode ${a.kode} sudah dipakai.`;

  if (!Number.isInteger(a.urutan) || a.urutan < 1 || a.urutan > 999) galat.urutan = "Urutan harus bilangan bulat 1–999.";

  const premis = [...new Set(a.premis)];
  if (premis.length === 0) galat.premis = "Pilih minimal satu premis.";
  else if (premis.length > 10) galat.premis = "Maksimal 10 premis per aturan.";
  else if (premis.some((p) => !perKode.has(p))) galat.premis = "Ada premis yang tidak dikenal.";
  else if (premis.some((p) => perKode.get(p)!.jenis === "TUJUAN")) galat.premis = "Kesimpulan (G1–G3) tidak boleh dipakai sebagai premis.";

  const konsekuen = perKode.get(a.konsekuen);
  if (!konsekuen) galat.konsekuen = "Pilih konsekuen.";
  else if (konsekuen.jenis === "DASAR") galat.konsekuen = "Konsekuen harus fakta antara (H) atau kesimpulan (G), bukan fakta dasar.";
  else if (premis.includes(a.konsekuen)) galat.konsekuen = "Konsekuen tidak boleh sama dengan salah satu premis.";

  if (!galat.premis && !galat.konsekuen) {
    const sama = semuaAturan.find(
      (x) =>
        x.id !== a.id &&
        x.konsekuen === a.konsekuen &&
        x.premis.length === premis.length &&
        x.premis.every((p) => premis.includes(p)),
    );
    if (sama) galat.premis = `Aturan dengan premis dan konsekuen yang sama sudah ada (${sama.kode}).`;
  }

  const penjelasan = a.penjelasan.trim();
  if (penjelasan.length < 3 || penjelasan.length > 300) galat.penjelasan = "Penjelasan 3–300 karakter.";

  return galat;
}

/** Peringatan atas basis aturan aktif. Tidak menghalangi penyimpanan. */
export function periksaBasis(aturan: AturanValidasi[], fakta: FaktaValidasi[]): string[] {
  const aktif = aturan.filter((a) => a.aktif);
  const perKode = new Map(fakta.map((f) => [f.kode, f]));
  const peringatan: string[] = [];

  const tujuan = fakta.filter((f) => f.jenis === "TUJUAN");
  for (const g of tujuan) {
    if (!aktif.some((a) => a.konsekuen === g.kode)) peringatan.push(`Tidak ada aturan aktif yang menghasilkan ${g.kode}.`);
  }

  // Fakta antara yang dipakai sebagai premis harus bisa dihasilkan aturan aktif lain.
  const dihasilkan = new Set(aktif.map((a) => a.konsekuen));
  for (const a of aktif) {
    const mati = a.premis.filter((p) => perKode.get(p)?.jenis === "ANTARA" && !dihasilkan.has(p));
    if (mati.length) peringatan.push(`${a.kode} tidak akan pernah aktif karena ${mati.join(", ")} tidak dihasilkan aturan aktif mana pun.`);
  }

  // Fakta antara yang dihasilkan tetapi tidak dipakai premis aturan aktif tidak memengaruhi kesimpulan.
  const dipakai = new Set(aktif.flatMap((a) => a.premis));
  for (const f of fakta.filter((x) => x.jenis === "ANTARA")) {
    if (dihasilkan.has(f.kode) && !dipakai.has(f.kode)) peringatan.push(`${f.kode} dihasilkan aturan, tetapi tidak dipakai sebagai premis aturan aktif mana pun.`);
  }

  return peringatan;
}
