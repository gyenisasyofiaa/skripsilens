"use client";

import { useMemo, useState } from "react";
import { Search, Trash2 } from "lucide-react";
import { normalisasiJudul } from "@/lib/rubrik-prodi";

export type BarisJudul = {
  id: string;
  judul: string;
  peminatan: string | null;
  status: string | null;
  tahun: number | null;
};

type DaftarJudulProps = {
  daftar: BarisJudul[];
  hapus: (data: FormData) => Promise<void>;
};

const TANPA = "__tanpa__";

export default function DaftarJudul({ daftar, hapus }: DaftarJudulProps) {
  const [cari, setCari] = useState("");
  const [peminatan, setPeminatan] = useState("");

  const kelompok = useMemo(() => {
    const hitung = new Map<string, number>();
    for (const j of daftar) {
      const k = j.peminatan ?? TANPA;
      hitung.set(k, (hitung.get(k) ?? 0) + 1);
    }
    return [...hitung].sort(([a], [b]) => (a === TANPA ? 1 : b === TANPA ? -1 : a.localeCompare(b)));
  }, [daftar]);

  const tersaring = useMemo(() => {
    const kata = normalisasiJudul(cari);
    return daftar.filter(
      (j) =>
        (!kata || normalisasiJudul(j.judul).includes(kata)) &&
        (!peminatan || (j.peminatan ?? TANPA) === peminatan),
    );
  }, [daftar, cari, peminatan]);

  const chip = (nilai: string, label: string, jumlah: number) => {
    const aktif = peminatan === nilai;
    return (
      <button
        key={nilai || "semua"}
        type="button"
        aria-pressed={aktif}
        onClick={() => setPeminatan(nilai)}
        className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium ${
          aktif ? "border-brand bg-brand text-white" : "border-neutral-300 bg-white text-neutral-700 hover:border-brand"
        }`}
      >
        {label}
        <span className={aktif ? "text-white/80" : "text-neutral-500"}>{jumlah}</span>
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <label className="relative">
        <span className="sr-only">Cari judul terdahulu</span>
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-500" aria-hidden="true" />
        <input
          type="search"
          value={cari}
          onChange={(e) => setCari(e.target.value)}
          placeholder="Cari judul, metode, atau objek, misal: k-means"
          className="w-full rounded-lg border border-neutral-300 bg-white py-2 pr-3 pl-9 text-sm focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
        />
      </label>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Saring per peminatan">
        {chip("", "Semua", daftar.length)}
        {kelompok.map(([k, n]) => chip(k, k === TANPA ? "Tanpa peminatan" : k, n))}
      </div>

      <p className="text-xs text-neutral-600" aria-live="polite">
        Menampilkan {tersaring.length} dari {daftar.length} judul
      </p>

      {tersaring.length === 0 ? (
        <p className="rounded-lg border border-dashed border-neutral-300 px-4 py-8 text-center text-sm text-neutral-600">
          {daftar.length ? "Tidak ada judul yang cocok dengan pencarian." : "Belum ada judul terdahulu. Tambahkan manual atau impor CSV."}
        </p>
      ) : (
        <ol className="flex flex-col divide-y divide-neutral-100">
          {tersaring.map((j) => (
            <li key={j.id} className="flex items-start gap-3 py-3">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-[13px] leading-relaxed font-medium text-neutral-900">{j.judul}</span>
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-600">
                  <span
                    className={`rounded-full px-2 py-0.5 ${j.peminatan ? "bg-brand/10 font-medium text-brand" : "bg-neutral-100"}`}
                  >
                    {j.peminatan ?? "Tanpa peminatan"}
                  </span>
                  {[j.status, j.tahun].filter(Boolean).join(" · ")}
                </span>
              </div>
              <form action={hapus}>
                <input type="hidden" name="id" value={j.id} />
                <button
                  type="submit"
                  aria-label={`Hapus judul ${j.judul}`}
                  className="flex size-9 shrink-0 items-center justify-center rounded-lg text-neutral-500 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </form>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
