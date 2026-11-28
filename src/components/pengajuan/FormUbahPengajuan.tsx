"use client";

import { useActionState, useEffect } from "react";
import { Save } from "lucide-react";
import { ubahPengajuan } from "@/app/(dashboard)/pengajuan/actions";
import { useTutupDialog } from "@/components/ui/Dialog";
import { Kolom, TombolKirim } from "@/components/ui/Form";
import { useToastHasil } from "@/components/ui/Toast";
import { STATE_AWAL } from "@/lib/validasi";

type Props = { id: string; nama: string; nim: string; pembimbing: string | null };

export default function FormUbahPengajuan({ id, nama, nim, pembimbing }: Props) {
  const [state, kirim] = useActionState(ubahPengajuan, STATE_AWAL);
  const tutup = useTutupDialog();
  useToastHasil(state);
  useEffect(() => {
    if (state.status === "berhasil") tutup();
  }, [state, tutup]);

  const v = state.status === "gagal" ? state.nilai : undefined;
  return (
    <form action={kirim} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="id" value={id} />
      <Kolom label="Nama mahasiswa" name="nama" required maxLength={100} defaultValue={v?.nama ?? nama} galat={state.galat?.nama} />
      <Kolom label="NIM / Nomor BP" name="nim" inputMode="numeric" required defaultValue={v?.nim ?? nim} galat={state.galat?.nim} />
      <Kolom
        label="Calon pembimbing"
        name="pembimbing"
        maxLength={100}
        defaultValue={v?.pembimbing ?? pembimbing ?? ""}
        galat={state.galat?.pembimbing}
        petunjuk="Boleh dikosongkan."
      />
      <p className="rounded-lg bg-neutral-50 px-3 py-2.5 text-xs leading-relaxed text-neutral-600">
        Judul tidak dapat diubah karena skor dihitung dari judul yang diunggah. Judul baru diajukan lewat Unggah revisi.
      </p>
      <TombolKirim memproses="Menyimpan..." className="self-start" ikon={<Save className="size-4" aria-hidden="true" />}>
        Simpan perubahan
      </TombolKirim>
    </form>
  );
}
