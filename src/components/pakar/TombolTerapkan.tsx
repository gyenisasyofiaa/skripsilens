"use client";

import { useActionState } from "react";
import { RefreshCw } from "lucide-react";
import { terapkanKeSemua } from "@/app/(dashboard)/basis-aturan/actions";
import { TombolKirim } from "@/components/ui/Form";
import { useToastHasil } from "@/components/ui/Toast";
import { STATE_AWAL } from "@/lib/validasi";

/** Menjalankan ulang inferensi semua judul aktif dengan basis aturan terbaru. */
export default function TombolTerapkan() {
  const [state, kirim] = useActionState(terapkanKeSemua, STATE_AWAL);
  useToastHasil(state);
  return (
    <form action={kirim}>
      <TombolKirim varian="garis" memproses="Menjalankan..." ikon={<RefreshCw className="size-4" aria-hidden="true" />}>
        Jalankan ulang semua judul aktif
      </TombolKirim>
    </form>
  );
}
