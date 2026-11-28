export type StatusRekomendasi = "DITERIMA" | "TIDAK_SINKRON" | "DITOLAK";

export type StatusKeputusan = "MENUNGGU" | "DISETUJUI" | "REVISI" | "DITOLAK";

export type RingkasanPengajuan = {
  id: string;
  namaMahasiswa: string;
  nim: string;
  judul: string;
  skorTotal: number;
  /** Hasil sinkron judul–isi saja. */
  rekomendasi: StatusRekomendasi;
  /** Gabungan sinkron judul–isi, formula judul, dan duplikasi. */
  rekomendasiAkhir: "DITERIMA" | "PERLU_REVISI" | "DITOLAK";
  duplikat: boolean;
  keputusan: StatusKeputusan;
};