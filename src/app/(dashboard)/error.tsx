"use client";

import { useEffect } from "react";
import { RotateCcw } from "lucide-react";
import HalamanGalat from "@/components/ui/HalamanGalat";

/** Halaman 500: tampil jika terjadi galat tak terduga di server saat memuat halaman. */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest = error instanceof Error && "digest" in error ? String(error.digest) : undefined;

  return (
    <HalamanGalat
      kode="500"
      judul="Terjadi kesalahan di server"
      pesan="Maaf, halaman ini gagal dimuat. Pastikan database berjalan, lalu coba lagi. Jika masih gagal, catat kode rujukan di bawah."
      rujukan={digest}
      aksi={
        <button
          type="button"
          onClick={() => retry()}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          Coba lagi
        </button>
      }
    />
  );
}
