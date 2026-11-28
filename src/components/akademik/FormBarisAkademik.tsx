"use client";

import { useActionState, useEffect, useRef } from "react";
import { Plus, Save } from "lucide-react";
import { simpanBarisAkademik } from "@/app/(dashboard)/data-akademik/actions";
import { useTutupDialog } from "@/components/ui/Dialog";
import { Kolom, PesanGalat, TombolKirim, kelasInput } from "@/components/ui/Form";
import { useToastHasil } from "@/components/ui/Toast";
import { STATE_AWAL } from "@/lib/validasi";

type Baris = {
  id: string;
  nomorBp: string;
  nama: string | null;
  sksTotal: number;
  sksPeminatan: number;
  lulusKp: boolean;
  krsSkripsi: boolean;
  mataKuliahLulus: string[];
};

export default function FormBarisAkademik({ pengaturanId, awal }: { pengaturanId: string; awal?: Baris }) {
  const [state, kirim] = useActionState(simpanBarisAkademik, STATE_AWAL);
  const tutup = useTutupDialog();
  const form = useRef<HTMLFormElement>(null);
  useToastHasil(state);

  useEffect(() => {
    if (state.status !== "berhasil") return;
    form.current?.reset();
    tutup();
  }, [state, tutup]);

  const v = state.status === "gagal" ? state.nilai : undefined;
  const g = state.galat;

  return (
    <form ref={form} action={kirim} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="pengaturanId" value={pengaturanId} />
      {awal && <input type="hidden" name="id" value={awal.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Kolom label="Nomor BP" name="nomorBp" inputMode="numeric" required defaultValue={v?.nomorBp ?? awal?.nomorBp} galat={g?.nomorBp} />
        <Kolom label="Nama" name="nama" maxLength={100} defaultValue={v?.nama ?? awal?.nama ?? ""} galat={g?.nama} />
        <Kolom label="SKS total" name="sksTotal" type="number" min={0} max={300} required defaultValue={v?.sksTotal ?? awal?.sksTotal} galat={g?.sksTotal} />
        <Kolom
          label="SKS peminatan"
          name="sksPeminatan"
          type="number"
          min={0}
          max={300}
          required
          defaultValue={v?.sksPeminatan ?? awal?.sksPeminatan}
          galat={g?.sksPeminatan}
        />
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <label className="flex items-center gap-2 text-sm text-neutral-900">
          <input type="checkbox" name="lulusKp" defaultChecked={v ? v.lulusKp === "on" : awal?.lulusKp} className="size-4 accent-brand" />
          Lulus Kerja Praktek
        </label>
        <label className="flex items-center gap-2 text-sm text-neutral-900">
          <input type="checkbox" name="krsSkripsi" defaultChecked={v ? v.krsSkripsi === "on" : awal?.krsSkripsi} className="size-4 accent-brand" />
          Sudah KRS Skripsi
        </label>
      </div>
      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-semibold text-neutral-900">Mata kuliah lulus</span>
        <textarea
          name="mataKuliahLulus"
          rows={3}
          defaultValue={v?.mataKuliahLulus ?? awal?.mataKuliahLulus.join("\n")}
          placeholder={"Satu mata kuliah per baris, misal:\nMetodologi Penelitian"}
          className={kelasInput}
        />
        <PesanGalat galat={g?.mataKuliahLulus} />
      </label>
      <TombolKirim
        memproses="Menyimpan..."
        className="self-start"
        ikon={awal ? <Save className="size-4" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
      >
        {awal ? "Simpan perubahan" : "Tambah mahasiswa"}
      </TombolKirim>
    </form>
  );
}
