/**
 * Batas ukuran PDF Bab 1. Vercel menolak request di atas 4,5 MB, jadi semua PDF dalam satu pengajuan
 * (sampai 3 judul) dikirim dalam satu request yang totalnya dibatasi 4 MB. PDF Bab 1 berteks
 * biasanya hanya puluhan sampai ratusan KB.
 */
export const MAKS_UKURAN_PDF = 4 * 1024 * 1024;
export const MAKS_TOTAL_UNGGAH = 4 * 1024 * 1024;
export const LABEL_MAKS_PDF = "4 MB";
