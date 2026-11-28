/**
 * Menyamakan perbedaan yang tidak mengubah isi: huruf besar/kecil, spasi dan baris baru,
 * jenis tanda kutip dan tanda hubung, serta pemenggalan kata di akhir baris PDF.
 */
export function normalisasi(teks: string) {
  return teks
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[‘’‚‛′]/g, "'")
    .replace(/[“”„‟″]/g, '"')
    .replace(/[‐-―−]/g, "-")
    .replace(/­/g, "")
    .replace(/(\p{L})-\s+(\p{Ll})/gu, "$1$2")
    .replace(/\s+/g, " ")
    .trim();
}

function rapikanKutipan(kutipan: string) {
  return kutipan
    .trim()
    .replace(/^["'“”‘’«»]+|["'“”‘’«»]+$/g, "")
    .replace(/^(?:\.{3}|…)\s*|\s*(?:\.{3}|…)$/g, "")
    .trim();
}

export const MIN_PANJANG_KUTIPAN = 15;

export type HasilCekKutipan = {
  valid: string[];
  tidakValid: string[];
};

/** Kutipan dianggap valid jika muncul apa adanya (setelah normalisasi) di salah satu sumber. */
export function cekKutipan(daftarKutipan: string[], sumber: string[]): HasilCekKutipan {
  const sumberNormal = sumber.map(normalisasi);
  const valid: string[] = [];
  const tidakValid: string[] = [];

  for (const mentah of daftarKutipan) {
    const kutipan = rapikanKutipan(mentah);
    if (!kutipan) continue;

    const normal = normalisasi(kutipan);
    const ditemukan =
      normal.length >= MIN_PANJANG_KUTIPAN && sumberNormal.some((teks) => teks.includes(normal));

    if (ditemukan && !valid.includes(kutipan)) {
      valid.push(kutipan);
    } else if (!ditemukan) {
      tidakValid.push(kutipan);
    }
  }

  return { valid, tidakValid };
}
