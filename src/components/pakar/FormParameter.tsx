"use client";

import { useActionState } from "react";
import { Save } from "lucide-react";
import { simpanParameter } from "@/app/(dashboard)/basis-aturan/actions";
import { TombolKirim, kelasInput } from "@/components/ui/Form";
import { useToastHasil } from "@/components/ui/Toast";
import type { ParameterAktif } from "@/lib/pakar/fakta";
import { STATE_AWAL } from "@/lib/validasi";

const KOLOM: { nama: keyof ParameterAktif; fakta: string; label: string; satuan: string }[] = [
  { nama: "ambangIdentikPersen", fakta: "F1", label: "Kemiripan minimal judul identik", satuan: "%" },
  { nama: "ambangSangatMiripPersen", fakta: "F2", label: "Kemiripan minimal judul sangat mirip", satuan: "%" },
  { nama: "ambangMetodeSamaPersen", fakta: "F2", label: "…atau bila metodenya sama", satuan: "%" },
  { nama: "minSkorSinkron", fakta: "F4", label: "Skor sinkron minimal (tinggi)", satuan: "/100" },
  { nama: "batasSkorTidakSinkron", fakta: "F8", label: "Skor sinkron di bawah ini rendah", satuan: "/100" },
];

export default function FormParameter({ awal, bolehUbah }: { awal: ParameterAktif; bolehUbah: boolean }) {
  const [state, kirim] = useActionState(simpanParameter, STATE_AWAL);
  useToastHasil(state);
  const v = state.status === "gagal" ? state.nilai : undefined;

  return (
    <form action={kirim} noValidate className="flex flex-col gap-3">
      <fieldset disabled={!bolehUbah} className="grid gap-3 sm:grid-cols-2">
        {KOLOM.map((k) => (
          <label key={k.nama} className="flex flex-col gap-1.5">
            <span className="text-[13px] text-neutral-900">
              <span className="font-mono font-semibold">{k.fakta}</span> · {k.label}
            </span>
            <span className="flex items-center gap-2">
              <input
                name={k.nama}
                type="number"
                min={1}
                max={100}
                step={1}
                required
                defaultValue={v?.[k.nama] ?? awal[k.nama]}
                className={`${kelasInput} max-w-28`}
              />
              <span className="text-xs text-neutral-600">{k.satuan}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <p className="text-xs leading-relaxed text-neutral-600">
        F5 (skor sedang) otomatis berada di antara batas F8 dan F4. Mengubah ambang membuat versi basis aturan baru dan menghitung
        ulang rekomendasi semua judul aktif.
      </p>
      {state.status === "gagal" && state.pesan && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">
          {state.pesan}
        </p>
      )}
      {bolehUbah && (
        <TombolKirim memproses="Menyimpan..." className="self-start" ikon={<Save className="size-4" aria-hidden="true" />}>
          Simpan ambang
        </TombolKirim>
      )}
    </form>
  );
}
