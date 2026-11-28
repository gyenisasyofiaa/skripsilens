"use client";

import { useActionState, useEffect, useRef } from "react";
import { Plus, Save } from "lucide-react";
import { tambahPengguna, ubahPengguna } from "@/app/(dashboard)/pengguna/actions";
import { useTutupDialog } from "@/components/ui/Dialog";
import { Kolom, PesanGalat, TombolKirim, kelasInput } from "@/components/ui/Form";
import { useToastHasil } from "@/components/ui/Toast";
import { LABEL_PERAN, type Peran } from "@/lib/izin";
import { STATE_AWAL } from "@/lib/validasi";

type NilaiAwal = { id: string; nama: string; email: string; peran: Peran; aktif: boolean };

export default function FormPengguna({ awal }: { awal?: NilaiAwal }) {
  const [state, kirim] = useActionState(awal ? ubahPengguna : tambahPengguna, STATE_AWAL);
  const tutup = useTutupDialog();
  const form = useRef<HTMLFormElement>(null);
  useToastHasil(state);

  useEffect(() => {
    if (state.status !== "berhasil") return;
    if (awal) tutup();
    else form.current?.reset();
  }, [state, awal, tutup]);

  const v = state.status === "gagal" ? state.nilai : undefined;
  const g = state.galat;

  return (
    <form ref={form} action={kirim} noValidate className="flex flex-col gap-4">
      {awal && <input type="hidden" name="id" value={awal.id} />}
      <Kolom label="Nama lengkap" name="nama" required maxLength={100} defaultValue={v?.nama ?? awal?.nama} galat={g?.nama} />
      <Kolom label="Email" name="email" type="email" required defaultValue={v?.email ?? awal?.email} galat={g?.email} />
      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-semibold text-neutral-900">Peran</span>
        <select name="peran" defaultValue={v?.peran ?? awal?.peran ?? "KAPRODI"} className={kelasInput}>
          {(Object.keys(LABEL_PERAN) as Peran[]).map((p) => (
            <option key={p} value={p}>
              {LABEL_PERAN[p]}
            </option>
          ))}
        </select>
        <PesanGalat galat={g?.peran} />
      </label>
      <Kolom
        label={awal ? "Password baru (opsional)" : "Password awal"}
        name="password"
        type="password"
        autoComplete="new-password"
        required={!awal}
        galat={g?.password}
        petunjuk={awal ? "Kosongkan jika tidak ingin mengatur ulang password." : "Minimal 8 karakter, berisi huruf dan angka."}
      />
      {awal && (
        <label className="flex items-center gap-2.5 text-sm text-neutral-900">
          <input type="checkbox" name="aktif" defaultChecked={v ? v.aktif === "on" : awal.aktif} className="size-4 accent-brand" />
          Akun aktif (boleh masuk)
        </label>
      )}
      <TombolKirim
        memproses="Menyimpan..."
        className="self-start"
        ikon={awal ? <Save className="size-4" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
      >
        {awal ? "Simpan perubahan" : "Tambah akun"}
      </TombolKirim>
    </form>
  );
}
