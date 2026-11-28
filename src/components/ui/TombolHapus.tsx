"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import { Trash2, TriangleAlert } from "lucide-react";
import { useToastHasil } from "@/components/ui/Toast";
import { TombolKirim } from "@/components/ui/Form";
import { STATE_AWAL, type StateForm } from "@/lib/validasi";

type TombolHapusProps = {
  aksi: (s: StateForm, data: FormData) => Promise<StateForm>;
  /** Data tersembunyi yang dikirim bersama form, misal { id }. */
  data?: Record<string, string>;
  judul: string;
  pesan: React.ReactNode;
  label?: string;
  labelKonfirmasi?: string;
  /** "ikon" untuk tombol kecil di baris tabel, "teks" untuk tautan merah. */
  tampilan?: "ikon" | "teks" | "tombol";
};

/** Tombol hapus dengan dialog konfirmasi, agar data tidak terhapus karena salah klik. */
export default function TombolHapus({
  aksi,
  data = {},
  judul,
  pesan,
  label = "Hapus",
  labelKonfirmasi = "Ya, hapus",
  tampilan = "ikon",
}: TombolHapusProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const idJudul = useId();
  const [state, kirim] = useActionState(aksi, STATE_AWAL);
  useToastHasil(state);

  useEffect(() => {
    if (state.status !== "awal") dialog.current?.close();
  }, [state]);

  const pemicu = {
    ikon: (
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-label={label}
        title={label}
        className="flex size-9 shrink-0 items-center justify-center rounded-lg text-neutral-500 hover:bg-red-50 hover:text-red-700"
      >
        <Trash2 className="size-4" aria-hidden="true" />
      </button>
    ),
    teks: (
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className="text-xs font-medium text-red-700 hover:underline"
      >
        {label}
      </button>
    ),
    tombol: (
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-red-200 bg-white px-4 text-sm font-semibold text-red-700 hover:bg-red-50"
      >
        <Trash2 className="size-4" aria-hidden="true" />
        {label}
      </button>
    ),
  }[tampilan];

  return (
    <>
      {pemicu}
      <dialog
        ref={dialog}
        aria-labelledby={idJudul}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-neutral-200 bg-white p-0 shadow-xl backdrop:bg-neutral-900/40"
      >
        <form action={kirim} className="flex flex-col gap-4 p-5 sm:p-6">
          {Object.entries(data).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          <div className="flex items-start gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-700">
              <TriangleAlert className="size-[18px]" aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-1">
              <h2 id={idJudul} className="text-[15px] font-semibold text-neutral-900">
                {judul}
              </h2>
              <div className="text-sm leading-relaxed text-neutral-600">{pesan}</div>
            </div>
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="min-h-10 rounded-lg border border-neutral-300 px-4 text-sm font-semibold text-neutral-800 hover:bg-neutral-50"
            >
              Batal
            </button>
            <TombolKirim varian="bahaya" memproses="Menghapus...">
              {labelKonfirmasi}
            </TombolKirim>
          </div>
        </form>
      </dialog>
    </>
  );
}
