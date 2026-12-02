"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, LoaderCircle } from "lucide-react";
import type { JenisKeputusan } from "@/generated/prisma/enums";
import { simpanKeputusan, type StateKeputusan } from "@/app/(dashboard)/analisis/[id]/actions";
import { useToastHasil } from "@/components/ui/Toast";

const PILIHAN: { nilai: JenisKeputusan; label: string; deskripsi: string; kelasAktif: string }[] = [
  {
    nilai: "DISETUJUI",
    label: "Disetujui",
    deskripsi: "Judul dapat dilanjutkan.",
    kelasAktif: "has-checked:border-green-600 has-checked:bg-green-50",
  },
  {
    nilai: "REVISI",
    label: "Revisi",
    deskripsi: "Perlu diperbaiki lalu diajukan ulang.",
    kelasAktif: "has-checked:border-amber-500 has-checked:bg-amber-50",
  },
  {
    nilai: "DITOLAK",
    label: "Ditolak",
    deskripsi: "Judul tidak dapat dilanjutkan.",
    kelasAktif: "has-checked:border-red-600 has-checked:bg-red-50",
  },
];

const STATE_AWAL: StateKeputusan = { status: "awal" };
/** Lama konfirmasi tampil sebelum otomatis kembali ke Beranda. */
const JEDA_KEMBALI_MS = 2000;

type FormKeputusanProps = {
  pengajuanId: string;
  keputusan: JenisKeputusan | null;
  catatan: string | null;
  /** Jika diisi, pilihan Disetujui dinonaktifkan dengan alasan ini. */
  alasanTidakBisaSetuju: string | null;
};

export default function FormKeputusan({ pengajuanId, keputusan, catatan, alasanTidakBisaSetuju }: FormKeputusanProps) {
  const [state, aksi, menyimpan] = useActionState(simpanKeputusan.bind(null, pengajuanId), STATE_AWAL);
  // Halaman disimpan Next.js saat berpindah menu (Activity), jadi state "berhasil" ikut tersimpan.
  // State yang sudah ditangani (sudah kembali ke Beranda) dicatat agar dialog dan pengalihan tidak terulang.
  const [stateDitangani, setStateDitangani] = useState<StateKeputusan | null>(null);
  const berhasil = state.status === "berhasil" && state !== stateDitangani;
  // Keberhasilan ditampilkan di dialog tengah layar, jadi toast hanya untuk kegagalan.
  useToastHasil(state.status === "berhasil" ? STATE_AWAL : state);
  const router = useRouter();
  const refKonfirmasi = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = refKonfirmasi.current;
    if (!berhasil || !dialog) return;
    if (!dialog.open) dialog.showModal();
    const timer = setTimeout(() => {
      setStateDitangani(state);
      router.push("/");
    }, JEDA_KEMBALI_MS);
    return () => {
      clearTimeout(timer);
      dialog.close();
    };
  }, [berhasil, state, router]);

  function keBeranda() {
    setStateDitangani(state);
    refKonfirmasi.current?.close();
    router.push("/");
  }
  const keputusanTerpilih = state.nilai?.keputusan ?? keputusan;
  const catatanTerisi = state.nilai?.catatan ?? catatan ?? "";

  return (
    <form action={aksi} noValidate className="flex flex-col gap-4">
      <fieldset
        className="flex flex-col gap-2"
        aria-describedby={state.galat?.keputusan ? "keputusan-error" : undefined}
      >
        <legend className="mb-2 text-[13px] font-semibold text-neutral-900">Keputusan</legend>
        {PILIHAN.map((pilihan) => (
          <label
            key={pilihan.nilai}
            className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-neutral-200 px-3 py-2.5 transition-colors hover:bg-neutral-50 has-focus-visible:ring-2 has-focus-visible:ring-brand/20 ${pilihan.kelasAktif}`}
          >
            <input
              type="radio"
              name="keputusan"
              value={pilihan.nilai}
              defaultChecked={keputusanTerpilih === pilihan.nilai}
              disabled={menyimpan || (pilihan.nilai === "DISETUJUI" && Boolean(alasanTidakBisaSetuju))}
              className="mt-0.5 size-4 accent-brand"
            />
            <span className="flex flex-col">
              <span className="text-sm font-semibold text-neutral-900">{pilihan.label}</span>
              <span className="text-xs text-neutral-600">
                {pilihan.nilai === "DISETUJUI" && alasanTidakBisaSetuju
                  ? `Tidak tersedia: ${alasanTidakBisaSetuju}`
                  : pilihan.deskripsi}
              </span>
            </span>
          </label>
        ))}
        {state.galat?.keputusan && (
          <p id="keputusan-error" className="text-xs text-red-700">
            {state.galat.keputusan}
          </p>
        )}
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="catatan" className="text-[13px] font-semibold text-neutral-900">
          Catatan <span className="font-normal text-neutral-600">(wajib untuk Revisi dan Ditolak)</span>
        </label>
        <textarea
          id="catatan"
          name="catatan"
          rows={4}
          maxLength={1000}
          defaultValue={catatanTerisi}
          disabled={menyimpan}
          placeholder="Alasan keputusan atau arahan perbaikan untuk mahasiswa"
          aria-invalid={Boolean(state.galat?.catatan)}
          aria-describedby={state.galat?.catatan ? "catatan-error" : undefined}
          className={`w-full resize-y rounded-lg border bg-white px-3 py-2.5 text-sm leading-relaxed text-neutral-900 placeholder:text-neutral-400 focus:ring-2 focus:ring-brand/20 focus:outline-none ${
            state.galat?.catatan ? "border-red-500" : "border-neutral-300 focus:border-brand"
          }`}
        />
        {state.galat?.catatan && (
          <p id="catatan-error" className="text-xs text-red-700">
            {state.galat.catatan}
          </p>
        )}
      </div>

      {state.status === "gagal" && state.pesan && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800">
          {state.pesan}
        </p>
      )}

      <dialog
        ref={refKonfirmasi}
        aria-labelledby="konfirmasi-keputusan"
        onCancel={(e) => {
          e.preventDefault();
          keBeranda();
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl border border-neutral-200 bg-white p-6 text-center shadow-xl backdrop:bg-neutral-900/30 backdrop:backdrop-blur-sm"
      >
        <CircleCheck className="mx-auto size-10 text-green-600" aria-hidden="true" />
        <p id="konfirmasi-keputusan" role="status" className="mt-3 text-[15px] font-semibold text-neutral-900">
          {state.pesan}
        </p>
        <p className="mt-1 text-sm text-neutral-600">Kembali ke Beranda...</p>
        <button
          type="button"
          onClick={keBeranda}
          className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover"
        >
          Ke Beranda sekarang
        </button>
      </dialog>

      <button
        type="submit"
        disabled={menyimpan || berhasil}
        className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-70"
      >
        {menyimpan && <LoaderCircle className="size-[18px] animate-spin" aria-hidden="true" />}
        {menyimpan ? "Menyimpan..." : keputusan ? "Perbarui Keputusan" : "Simpan Keputusan"}
      </button>
    </form>
  );
}
