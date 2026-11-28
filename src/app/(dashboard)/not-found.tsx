import HalamanGalat from "@/components/ui/HalamanGalat";

/** 404 di dalam dashboard (misal pengajuan yang sudah dihapus), sidebar tetap tampil. */
export default function NotFound() {
  return (
    <HalamanGalat
      kode="404"
      judul="Data tidak ditemukan"
      pesan="Data yang Anda cari tidak ada atau sudah dihapus. Cari lagi dari Daftar Pengajuan."
    />
  );
}
