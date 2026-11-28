/**
 * Basis pengetahuan bawaan sistem pakar rekomendasi ACC judul.
 * Dipakai oleh migrasi awal (data pertama di database) dan tombol
 * "Kembalikan ke aturan bawaan" di menu Basis Aturan.
 *
 * Jenis fakta:
 * - DASAR  (F..): dihasilkan modul NLP (similarity, formula judul, skor sinkron, peminatan, syarat).
 * - ANTARA (H..): hasil aturan tahap 1, dipakai sebagai premis aturan tahap 2.
 * - TUJUAN (G..): kesimpulan akhir (DITERIMA, PERLU REVISI, DITOLAK).
 */

export type JenisFakta = "DASAR" | "ANTARA" | "TUJUAN";
export type HasilPakar = "DITERIMA" | "PERLU_REVISI" | "DITOLAK";

export type ParameterFakta = Record<string, number>;

export type DefinisiFakta = {
  kode: string;
  jenis: JenisFakta;
  deskripsi: string;
  urutan: number;
  parameter?: ParameterFakta;
  hasil?: HasilPakar;
};

export type DefinisiAturan = {
  kode: string;
  urutan: number;
  premis: string[];
  konsekuen: string;
  penjelasan: string;
};

/** Ambang bawaan, sama dengan yang dipakai modul NLP sebelum ada sistem pakar. */
export const PARAMETER_BAWAAN = {
  F1: { ambangPersen: 80 },
  F2: { ambangPersen: 50, ambangMetodeSamaPersen: 35 },
  F4: { minSkor: 75 },
  F8: { batasSkor: 50 },
} satisfies Record<string, ParameterFakta>;

export const FAKTA_BAWAAN: DefinisiFakta[] = [
  { kode: "F1", jenis: "DASAR", urutan: 1, deskripsi: "Judul identik dengan judul terdahulu", parameter: PARAMETER_BAWAAN.F1 },
  { kode: "F2", jenis: "DASAR", urutan: 2, deskripsi: "Judul sangat mirip dengan judul terdahulu", parameter: PARAMETER_BAWAAN.F2 },
  { kode: "F3", jenis: "DASAR", urutan: 3, deskripsi: "Formula judul lengkap (4/4 komponen)" },
  { kode: "F4", jenis: "DASAR", urutan: 4, deskripsi: "Skor sinkron judul–isi tinggi", parameter: PARAMETER_BAWAAN.F4 },
  { kode: "F5", jenis: "DASAR", urutan: 5, deskripsi: "Skor sinkron judul–isi sedang" },
  { kode: "F6", jenis: "DASAR", urutan: 6, deskripsi: "Judul sesuai peminatan prodi" },
  { kode: "F7", jenis: "DASAR", urutan: 7, deskripsi: "Syarat akademik terpenuhi" },
  { kode: "F8", jenis: "DASAR", urutan: 8, deskripsi: "Skor sinkron judul–isi rendah", parameter: PARAMETER_BAWAAN.F8 },
  { kode: "F9", jenis: "DASAR", urutan: 9, deskripsi: "Subbab 1.1 Latar Belakang tidak ditemukan" },
  { kode: "F10", jenis: "DASAR", urutan: 10, deskripsi: "Formula judul belum lengkap (< 4/4 komponen)" },
  { kode: "F11", jenis: "DASAR", urutan: 11, deskripsi: "Tidak ada judul terdahulu yang identik atau sangat mirip" },
  { kode: "F12", jenis: "DASAR", urutan: 12, deskripsi: "Peminatan judul tidak terdeteksi" },
  { kode: "F13", jenis: "DASAR", urutan: 13, deskripsi: "Syarat akademik belum terpenuhi" },

  { kode: "H1", jenis: "ANTARA", urutan: 21, deskripsi: "Judul orisinal" },
  { kode: "H2", jenis: "ANTARA", urutan: 22, deskripsi: "Judul duplikat" },
  { kode: "H3", jenis: "ANTARA", urutan: 23, deskripsi: "Judul perlu dibedakan dari judul terdahulu" },
  { kode: "H4", jenis: "ANTARA", urutan: 24, deskripsi: "Isi Bab 1 layak (sinkron dengan judul)" },
  { kode: "H5", jenis: "ANTARA", urutan: 25, deskripsi: "Isi Bab 1 perlu perbaikan" },
  { kode: "H6", jenis: "ANTARA", urutan: 26, deskripsi: "Isi Bab 1 tidak layak" },
  { kode: "H7", jenis: "ANTARA", urutan: 27, deskripsi: "Judul layak secara formal" },
  { kode: "H8", jenis: "ANTARA", urutan: 28, deskripsi: "Judul perlu perbaikan formal" },

  { kode: "G1", jenis: "TUJUAN", urutan: 31, deskripsi: "Judul DITERIMA", hasil: "DITERIMA" },
  { kode: "G2", jenis: "TUJUAN", urutan: 32, deskripsi: "Judul PERLU REVISI", hasil: "PERLU_REVISI" },
  { kode: "G3", jenis: "TUJUAN", urutan: 33, deskripsi: "Judul DITOLAK", hasil: "DITOLAK" },
];

export const ATURAN_BAWAAN: DefinisiAturan[] = [
  // Tahap 1: fakta dasar → fakta antara
  { kode: "R1", urutan: 1, premis: ["F1"], konsekuen: "H2", penjelasan: "Judul identik dengan judul terdahulu." },
  { kode: "R2", urutan: 2, premis: ["F2"], konsekuen: "H3", penjelasan: "Judul sangat mirip dengan judul terdahulu, perlu pembeda (objek, metode, atau data)." },
  { kode: "R3", urutan: 3, premis: ["F11"], konsekuen: "H1", penjelasan: "Tidak ditemukan judul terdahulu yang identik atau sangat mirip." },
  { kode: "R4", urutan: 4, premis: ["F4"], konsekuen: "H4", penjelasan: "Isi Bab 1 sinkron dengan judul." },
  { kode: "R5", urutan: 5, premis: ["F5"], konsekuen: "H5", penjelasan: "Sebagian subbab Bab 1 kurang sinkron dengan judul." },
  { kode: "R6", urutan: 6, premis: ["F8"], konsekuen: "H6", penjelasan: "Isi Bab 1 tidak sinkron dengan judul." },
  { kode: "R7", urutan: 7, premis: ["F9"], konsekuen: "H6", penjelasan: "Subbab Latar Belakang tidak ditemukan." },
  { kode: "R8", urutan: 8, premis: ["F3", "F6"], konsekuen: "H7", penjelasan: "Formula judul lengkap dan sesuai peminatan." },
  { kode: "R9", urutan: 9, premis: ["F10"], konsekuen: "H8", penjelasan: "Formula judul belum lengkap." },
  { kode: "R10", urutan: 10, premis: ["F12"], konsekuen: "H8", penjelasan: "Judul tidak masuk peminatan prodi." },
  // Tahap 2: fakta antara → kesimpulan
  { kode: "R11", urutan: 11, premis: ["H2"], konsekuen: "G3", penjelasan: "Judul sudah pernah diteliti." },
  { kode: "R12", urutan: 12, premis: ["H6"], konsekuen: "G3", penjelasan: "Isi Bab 1 tidak layak untuk judul ini." },
  { kode: "R13", urutan: 13, premis: ["H3"], konsekuen: "G2", penjelasan: "Bedakan judul dari judul terdahulu yang sangat mirip." },
  { kode: "R14", urutan: 14, premis: ["H5"], konsekuen: "G2", penjelasan: "Perbaiki subbab yang kurang sinkron dengan judul." },
  { kode: "R15", urutan: 15, premis: ["H8"], konsekuen: "G2", penjelasan: "Lengkapi formula judul atau sesuaikan dengan peminatan." },
  { kode: "R16", urutan: 16, premis: ["F13"], konsekuen: "G2", penjelasan: "Lengkapi syarat akademik." },
  { kode: "R17", urutan: 17, premis: ["H1", "H4", "H7", "F7"], konsekuen: "G1", penjelasan: "Semua kriteria terpenuhi." },
];

/** Kesimpulan bila tidak ada aturan yang menghasilkan tujuan (aturan R0). */
export const KESIMPULAN_BAWAAN: HasilPakar = "PERLU_REVISI";
export const PENJELASAN_R0 = "Fakta belum cukup untuk menarik kesimpulan. Kaprodi perlu memeriksa secara manual.";

export const PRIORITAS_HASIL: Record<HasilPakar, number> = { DITOLAK: 3, PERLU_REVISI: 2, DITERIMA: 1 };

export const LABEL_HASIL: Record<HasilPakar, string> = {
  DITERIMA: "DITERIMA",
  PERLU_REVISI: "PERLU REVISI",
  DITOLAK: "DITOLAK",
};
