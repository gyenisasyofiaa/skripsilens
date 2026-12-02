/**
 * Batas ukuran PDF Bab 1. Semua PDF dalam satu pengajuan (sampai 3 judul) dikirim dalam satu request
 * yang totalnya dibatasi 4 MB, supaya server kecil (VPS 1 GB) tidak menampung unggahan besar di memori.
 * PDF Bab 1 berteks biasanya hanya puluhan sampai ratusan KB.
 */
export const MAKS_UKURAN_PDF = 4 * 1024 * 1024;
export const MAKS_TOTAL_UNGGAH = 4 * 1024 * 1024;
export const LABEL_MAKS_PDF = "4 MB";
