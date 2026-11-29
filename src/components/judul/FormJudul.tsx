"use client";

import { useActionState, useEffect, useRef } from "react";
import { Plus, Save } from "lucide-react";
import { tambahJudulTerdahulu, ubahJudulTerdahulu } from "@/app/(dashboard)/judul-terdahulu/actions";
import { useTutupDialog } from "@/components/ui/Dialog";
import { PesanGalat, TombolKirim, kelasInput } from "@/components/ui/Form";
import { useToastHasil } from "@/components/ui/Toast";
import { STATE_AWAL } from "@/lib/validasi";

type NilaiJudul = { id: string; judul: string; peminatan: string | null; status: string | null; tahun: number | null };

type FormJudulProps = {
  peminatan: string[];
  /** Diisi saat mengubah judul yang sudah ada. */
  awal?: NilaiJudul;
};

export default function FormJudul({ peminatan, awal }: FormJudulProps) {
  const [state, kirim] = useActionState(awal ? ubahJudulTerdahulu : tambahJudulTerdahulu, STATE_AWAL);
  const form = useRef<HTMLFormElement>(null);
  const tutup = useTutupDialog();
  useToastHasil(state);

  useEffect(() => {
    if (state.status !== "berhasil") return;
    if (awal) tutup();
    else form.current?.reset();
  }, [state, awal, tutup]);

  const v = state.status === "gagal" ? state.nilai : undefined;
  const g = state.galat;
  const opsiPeminatan = awal?.peminatan && !peminatan.includes(awal.peminatan) ? [awal.peminatan, ...peminatan] : peminatan;

  return (
    <form ref={form} action={kirim} noValidate className="flex flex-col gap-3">
      {awal && <input type="hidden" name="id" value={awal.id} />}
      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-semibold text-neutral-900">Judul skripsi</span>
        <textarea
          name="judul"
          rows={3}
          required
          minLength={10}
          maxLength={300}
          placeholder="Judul lengkap"
          defaultValue={v?.judul ?? awal?.judul}
          aria-invalid={g?.judul ? true : undefined}
          className={kelasInput}
        />
        <PesanGalat galat={g?.judul} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-semibold text-neutral-900">Peminatan</span>
        <select name="peminatan" defaultValue={v?.peminatan ?? awal?.peminatan ?? ""} className={kelasInput}>
          <option value="">Tidak diisi</option>
          {opsiPeminatan.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <PesanGalat galat={g?.peminatan} />
      </label>
      <div className="grid grid-cols-[minmax(0,1fr)_6.5rem] gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-neutral-900">Status</span>
          <select name="status" defaultValue={v?.status ?? awal?.status ?? "Dalam Proses"} className={kelasInput}>
            <option value="">Tidak diisi</option>
            <option>Dalam Proses</option>
            <option>Sudah Wisuda</option>
            {/* Nilai lama di luar dua pilihan di atas (misal "Selesai") tetap bisa dipertahankan. */}
            {awal?.status && !["Dalam Proses", "Sudah Wisuda"].includes(awal.status) && <option>{awal.status}</option>}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-neutral-900">Tahun</span>
          <input
            name="tahun"
            type="number"
            inputMode="numeric"
            min={1990}
            max={2100}
            placeholder="2025"
            defaultValue={v?.tahun ?? awal?.tahun ?? ""}
            aria-invalid={g?.tahun ? true : undefined}
            className={kelasInput}
          />
        </label>
      </div>
      <PesanGalat galat={g?.tahun} />

      <TombolKirim
        memproses="Menyimpan..."
        className="self-start"
        ikon={awal ? <Save className="size-4" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
      >
        {awal ? "Simpan perubahan" : "Tambah judul"}
      </TombolKirim>
    </form>
  );
}
