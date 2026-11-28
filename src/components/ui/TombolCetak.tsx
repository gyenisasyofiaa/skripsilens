"use client";

import { Printer } from "lucide-react";

/** Membuka dialog cetak browser. Pilih "Simpan sebagai PDF" untuk mendapatkan file PDF. */
export default function TombolCetak() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover"
    >
      <Printer className="size-4" aria-hidden="true" />
      Cetak / Simpan PDF
    </button>
  );
}
