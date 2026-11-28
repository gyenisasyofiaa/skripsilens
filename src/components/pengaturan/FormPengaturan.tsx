"use client";

import { useActionState, useState } from "react";
import { CircleCheck, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { simpanPengaturan, type StatePengaturan } from "@/app/(dashboard)/pengaturan/actions";
import { useToastHasil } from "@/components/ui/Toast";

type NilaiAwal = {
  id: string;
  tahunAjaran: string;
  semester: "GANJIL" | "GENAP";
  minSksTotal: number;
  minSksPeminatan: number;
  maksPengajuan: number;
  maksJudul: number;
  wajibKp: boolean;
  wajibKrs: boolean;
  mataKuliahWajib: string[];
  peminatan: { nama: string; kataKunci: string[] }[];
};

const STATE_AWAL: StatePengaturan = { status: "awal" };

const kelasInput =
  "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none";
const kelasLabel = "text-[13px] font-semibold text-neutral-900";

export default function FormPengaturan({ nilaiAwal }: { nilaiAwal: NilaiAwal }) {
  const [state, aksi, menyimpan] = useActionState(simpanPengaturan, STATE_AWAL);
  useToastHasil(state);
  const [mataKuliah, setMataKuliah] = useState(nilaiAwal.mataKuliahWajib);
  const [peminatan, setPeminatan] = useState(
    nilaiAwal.peminatan.map((p) => ({ nama: p.nama, kataKunci: p.kataKunci.join(", ") })),
  );

  const peminatanJson = JSON.stringify(
    peminatan.map((p) => ({
      nama: p.nama,
      kataKunci: p.kataKunci.split(",").map((k) => k.trim()).filter(Boolean),
    })),
  );

  return (
    <form action={aksi} className="flex flex-col gap-6 rounded-xl border border-neutral-200 bg-white p-5 sm:p-6">
      <h2 className="text-[15px] font-semibold text-neutral-900">
        {nilaiAwal.id ? "Ubah syarat periode" : "Periode baru"}
      </h2>

      <input type="hidden" name="id" value={nilaiAwal.id} />
      <input type="hidden" name="mataKuliahWajib" value={JSON.stringify(mataKuliah)} />
      <input type="hidden" name="peminatan" value={peminatanJson} />

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className={kelasLabel}>Tahun ajaran</span>
          <input name="tahunAjaran" defaultValue={nilaiAwal.tahunAjaran} placeholder="2026/2027" required className={kelasInput} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={kelasLabel}>Semester</span>
          <select name="semester" defaultValue={nilaiAwal.semester} className={kelasInput}>
            <option value="GANJIL">Ganjil</option>
            <option value="GENAP">Genap</option>
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={kelasLabel}>Minimal SKS total</span>
          <input type="number" name="minSksTotal" min={0} max={200} defaultValue={nilaiAwal.minSksTotal} className={kelasInput} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={kelasLabel}>Minimal SKS peminatan</span>
          <input type="number" name="minSksPeminatan" min={0} max={200} defaultValue={nilaiAwal.minSksPeminatan} className={kelasInput} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={kelasLabel}>Maksimal pengajuan per mahasiswa</span>
          <input type="number" name="maksPengajuan" min={1} max={10} defaultValue={nilaiAwal.maksPengajuan} className={kelasInput} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={kelasLabel}>Maksimal judul per pengajuan</span>
          <input type="number" name="maksJudul" min={1} max={3} defaultValue={nilaiAwal.maksJudul} className={kelasInput} />
        </label>
      </div>

      <div className="flex flex-col gap-2">
        <label className="flex items-center gap-2.5 text-sm text-neutral-900">
          <input type="checkbox" name="wajibKp" defaultChecked={nilaiAwal.wajibKp} className="size-4 accent-brand" />
          Wajib lulus Kerja Praktek
        </label>
        <label className="flex items-center gap-2.5 text-sm text-neutral-900">
          <input type="checkbox" name="wajibKrs" defaultChecked={nilaiAwal.wajibKrs} className="size-4 accent-brand" />
          Wajib mengontrak Skripsi di KRS semester berjalan
        </label>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className={`${kelasLabel} mb-2`}>Mata kuliah wajib lulus</legend>
        {mataKuliah.map((mk, i) => (
          <div key={i} className="flex gap-2">
            <input
              value={mk}
              aria-label={`Mata kuliah ${i + 1}`}
              onChange={(e) => setMataKuliah((d) => d.map((v, j) => (j === i ? e.target.value : v)))}
              className={kelasInput}
            />
            <button
              type="button"
              onClick={() => setMataKuliah((d) => d.filter((_, j) => j !== i))}
              aria-label={`Hapus ${mk || "mata kuliah"}`}
              className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-neutral-300 text-neutral-600 hover:bg-neutral-50"
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() => setMataKuliah((d) => [...d, ""])}
          className="inline-flex min-h-9 items-center gap-1.5 self-start text-[13px] font-medium text-brand hover:underline"
        >
          <Plus className="size-4" aria-hidden="true" />
          Tambah mata kuliah
        </button>
        <p className="text-xs text-neutral-600">
          Nama harus sama dengan isi kolom <code>mk_lulus</code> di file CSV (huruf besar/kecil tidak berpengaruh).
        </p>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className={`${kelasLabel} mb-2`}>Peminatan</legend>
        {peminatan.map((p, i) => (
          <div key={i} className="flex flex-col gap-2 rounded-lg border border-neutral-200 p-3">
            <div className="flex gap-2">
              <input
                value={p.nama}
                placeholder="Nama peminatan"
                aria-label={`Nama peminatan ${i + 1}`}
                onChange={(e) => setPeminatan((d) => d.map((v, j) => (j === i ? { ...v, nama: e.target.value } : v)))}
                className={`${kelasInput} font-medium`}
              />
              <button
                type="button"
                onClick={() => setPeminatan((d) => d.filter((_, j) => j !== i))}
                aria-label={`Hapus peminatan ${p.nama}`}
                className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-neutral-300 text-neutral-600 hover:bg-neutral-50"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </div>
            <textarea
              value={p.kataKunci}
              rows={3}
              aria-label={`Kata kunci ${p.nama}`}
              placeholder="Kata kunci metode, dipisah koma"
              onChange={(e) => setPeminatan((d) => d.map((v, j) => (j === i ? { ...v, kataKunci: e.target.value } : v)))}
              className={`${kelasInput} text-[13px] leading-relaxed`}
            />
          </div>
        ))}
        <button
          type="button"
          onClick={() => setPeminatan((d) => [...d, { nama: "", kataKunci: "" }])}
          className="inline-flex min-h-9 items-center gap-1.5 self-start text-[13px] font-medium text-brand hover:underline"
        >
          <Plus className="size-4" aria-hidden="true" />
          Tambah peminatan
        </button>
        <p className="text-xs text-neutral-600">
          Kata kunci dipakai untuk mendeteksi metode di judul dan menentukan peminatan proposal.
        </p>
      </fieldset>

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
        className="flex min-h-11 items-center justify-center gap-2 self-start rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-70"
      >
        {menyimpan && <LoaderCircle className="size-[18px] animate-spin" aria-hidden="true" />}
        {menyimpan ? "Menyimpan..." : "Simpan Pengaturan"}
      </button>
    </form>
  );
}
