"use client";

import { useActionState, useEffect, useRef } from "react";
import { Plus, Save } from "lucide-react";
import { simpanFaktaAntara } from "@/app/(dashboard)/basis-aturan/actions";
import { useTutupDialog } from "@/components/ui/Dialog";
import { PesanGalat, TombolKirim, kelasInput } from "@/components/ui/Form";
import { useToastHasil } from "@/components/ui/Toast";
import { STATE_AWAL } from "@/lib/validasi";

type Props = {
  awal?: { id: string; kode: string; deskripsi: string };
  saranKode?: string;
};

export default function FormFaktaAntara({ awal, saranKode }: Props) {
  const [state, kirim] = useActionState(simpanFaktaAntara, STATE_AWAL);
  const form = useRef<HTMLFormElement>(null);
  const tutup = useTutupDialog();
  useToastHasil(state);

  useEffect(() => {
    if (state.status !== "berhasil") return;
    tutup();
    if (!awal) form.current?.reset();
  }, [state, awal, tutup]);

  const v = state.status === "gagal" ? state.nilai : undefined;
  const g = state.galat;

  return (
    <form ref={form} action={kirim} noValidate className="flex flex-col gap-3">
      {awal && <input type="hidden" name="id" value={awal.id} />}
      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-semibold text-neutral-900">Kode</span>
        <input
          name="kode"
          required
          maxLength={4}
          defaultValue={v?.kode ?? awal?.kode ?? saranKode}
          aria-invalid={g?.kode ? true : undefined}
          className={`${kelasInput} max-w-28 font-mono uppercase`}
        />
        <PesanGalat galat={g?.kode} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-semibold text-neutral-900">Deskripsi</span>
        <input
          name="deskripsi"
          required
          maxLength={200}
          defaultValue={v?.deskripsi ?? awal?.deskripsi}
          placeholder="Misal: Judul memakai data primer"
          aria-invalid={g?.deskripsi ? true : undefined}
          className={kelasInput}
        />
        <PesanGalat galat={g?.deskripsi} />
      </label>
      <TombolKirim memproses="Menyimpan..." ikon={awal ? <Save className="size-4" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}>
        {awal ? "Simpan fakta" : "Tambah fakta antara"}
      </TombolKirim>
    </form>
  );
}
