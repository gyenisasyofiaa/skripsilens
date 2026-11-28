import type { Metadata } from "next";
import HalamanGalat from "@/components/ui/HalamanGalat";

export const metadata: Metadata = { title: "Halaman Tidak Ditemukan" };

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-neutral-50">
      <HalamanGalat
        kode="404"
        judul="Halaman tidak ditemukan"
        pesan="Alamat yang Anda buka salah atau datanya sudah dihapus. Periksa kembali alamatnya, atau kembali ke Beranda."
      />
    </main>
  );
}
