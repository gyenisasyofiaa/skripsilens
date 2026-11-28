"use client";

import { useActionState, useEffect, useRef } from "react";
import { Plus, Save } from "lucide-react";
import { simpanAturan } from "@/app/(dashboard)/basis-aturan/actions";
import { useTutupDialog } from "@/components/ui/Dialog";
import { PesanGalat, TombolKirim, kelasInput } from "@/components/ui/Form";
import { useToastHasil } from "@/components/ui/Toast";
import { STATE_AWAL } from "@/lib/validasi";

export type OpsiFakta = { kode: string; jenis: "DASAR" | "ANTARA" | "TUJUAN"; deskripsi: string };
export type NilaiAturan = { id: string; kode: string; urutan: number; premis: string[]; konsekuen: string; penjelasan: string; aktif: boolean };

type Props = {
  fakta: OpsiFakta[];
  /** Diisi saat mengubah aturan yang sudah ada. */
  awal?: NilaiAturan;
  /** Saran kode dan urutan untuk aturan baru. */
  saran?: { kode: string; urutan: number };
};

const LABEL_KELOMPOK = { DASAR: "Fakta dasar (F)", ANTARA: "Fakta antara (H)", TUJUAN: "Kesimpulan (G)" } as const;

export default function FormAturan({ fakta, awal, saran }: Props) {
  const [state, kirim] = useActionState(simpanAturan, STATE_AWAL);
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
  const premisTerpilih = new Set(v ? (v.premis ? v.premis.split(",") : []) : (awal?.premis ?? []));
  const kelompokPremis = (["DASAR", "ANTARA"] as const).map((jenis) => ({ jenis, daftar: fakta.filter((f) => f.jenis === jenis) }));
  const opsiKonsekuen = fakta.filter((f) => f.jenis !== "DASAR");

  return (
    <form ref={form} action={kirim} noValidate className="flex flex-col gap-4">
      {awal && <input type="hidden" name="id" value={awal.id} />}
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-neutral-900">Kode aturan</span>
          <input
            name="kode"
            required
            maxLength={4}
            defaultValue={v?.kode ?? awal?.kode ?? saran?.kode}
            aria-invalid={g?.kode ? true : undefined}
            className={`${kelasInput} font-mono uppercase`}
          />
          <PesanGalat galat={g?.kode} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-neutral-900">Urutan</span>
          <input
            name="urutan"
            type="number"
            min={1}
            max={999}
            required
            defaultValue={v?.urutan ?? awal?.urutan ?? saran?.urutan}
            aria-invalid={g?.urutan ? true : undefined}
            className={kelasInput}
          />
          <PesanGalat galat={g?.urutan} />
        </label>
      </div>

      <fieldset className="flex flex-col gap-2" aria-describedby={g?.premis ? "premis-galat" : undefined}>
        <legend className="mb-1 text-[13px] font-semibold text-neutral-900">
          IF (premis, semuanya harus benar: digabung dengan DAN)
        </legend>
        {kelompokPremis.map(({ jenis, daftar }) => (
          <div key={jenis} className="flex flex-col gap-1">
            <span className="text-xs font-medium text-neutral-600">{LABEL_KELOMPOK[jenis]}</span>
            <div className="grid gap-1 sm:grid-cols-2">
              {daftar.map((f) => (
                <label key={f.kode} className="flex min-h-9 cursor-pointer items-start gap-2 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs has-checked:border-brand has-checked:bg-brand/5">
                  <input type="checkbox" name="premis" value={f.kode} defaultChecked={premisTerpilih.has(f.kode)} className="mt-0.5 accent-brand" />
                  <span>
                    <span className="font-mono font-semibold">{f.kode}</span> {f.deskripsi}
                  </span>
                </label>
              ))}
            </div>
          </div>
        ))}
        {g?.premis && (
          <span id="premis-galat" className="text-xs text-red-700">
            {g.premis}
          </span>
        )}
      </fieldset>

      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-semibold text-neutral-900">THEN (konsekuen)</span>
        <select
          name="konsekuen"
          required
          defaultValue={v?.konsekuen ?? awal?.konsekuen ?? ""}
          aria-invalid={g?.konsekuen ? true : undefined}
          className={kelasInput}
        >
          <option value="" disabled>
            Pilih fakta antara atau kesimpulan
          </option>
          {(["ANTARA", "TUJUAN"] as const).map((jenis) => (
            <optgroup key={jenis} label={LABEL_KELOMPOK[jenis]}>
              {opsiKonsekuen
                .filter((f) => f.jenis === jenis)
                .map((f) => (
                  <option key={f.kode} value={f.kode}>
                    {f.kode} · {f.deskripsi}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
        <PesanGalat galat={g?.konsekuen} />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-semibold text-neutral-900">Penjelasan untuk Kaprodi</span>
        <textarea
          name="penjelasan"
          rows={2}
          required
          maxLength={300}
          defaultValue={v?.penjelasan ?? awal?.penjelasan}
          placeholder="Alasan yang tampil saat aturan ini aktif"
          aria-invalid={g?.penjelasan ? true : undefined}
          className={kelasInput}
        />
        <PesanGalat galat={g?.penjelasan} />
      </label>

      <label className="flex items-center gap-2 text-[13px] text-neutral-900">
        <input type="checkbox" name="aktif" defaultChecked={v ? v.aktif === "on" : (awal?.aktif ?? true)} className="accent-brand" />
        Aturan aktif (dipakai mesin inferensi)
      </label>

      {state.status === "gagal" && state.pesan && !g && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">
          {state.pesan}
        </p>
      )}

      <TombolKirim memproses="Menyimpan..." ikon={awal ? <Save className="size-4" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}>
        {awal ? "Simpan aturan" : "Tambah aturan"}
      </TombolKirim>
    </form>
  );
}
