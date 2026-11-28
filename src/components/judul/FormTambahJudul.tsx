"use client";

import { useActionState, useEffect, useRef } from "react";
import { CircleCheck, LoaderCircle, Plus } from "lucide-react";
import type { StateImpor } from "@/types/impor";

type FormTambahJudulProps = {
  aksi: (s: StateImpor, data: FormData) => Promise<StateImpor>;
  peminatan: string[];
};

const kelasInput =
  "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none";

export default function FormTambahJudul({ aksi, peminatan }: FormTambahJudulProps) {
  const [state, kirim, menyimpan] = useActionState(aksi, { status: "awal" });
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.status === "berhasil") form.current?.reset();
  }, [state]);

  return (
    <form ref={form} action={kirim} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-semibold text-neutral-900">Judul skripsi</span>
        <textarea name="judul" rows={3} required minLength={10} placeholder="Judul lengkap" className={kelasInput} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-semibold text-neutral-900">Peminatan</span>
        <select name="peminatan" defaultValue="" className={kelasInput}>
          <option value="">Tidak diisi</option>
          {peminatan.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-[minmax(0,1fr)_6.5rem] gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-neutral-900">Status</span>
          <select name="status" defaultValue="Dalam Proses" className={kelasInput}>
            <option>Dalam Proses</option>
            <option>Selesai</option>
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-neutral-900">Tahun</span>
          <input name="tahun" type="number" inputMode="numeric" min={1990} max={2100} placeholder="2025" className={kelasInput} />
        </label>
      </div>

      {state.status === "gagal" && state.pesan && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800">
          {state.pesan}
        </p>
      )}
      {state.status === "berhasil" && !menyimpan && (
        <p role="status" className="flex items-center gap-2 text-sm text-green-800">
          <CircleCheck className="size-4" aria-hidden="true" />
          {state.pesan}
        </p>
      )}

      <button
        type="submit"
        disabled={menyimpan}
        className="flex min-h-10 items-center justify-center gap-2 self-start rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-70"
      >
        {menyimpan ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
        Tambah judul
      </button>
    </form>
  );
}
