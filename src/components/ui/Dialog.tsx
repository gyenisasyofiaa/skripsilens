"use client";

import { createContext, use, useId, useRef } from "react";
import { Pencil, X } from "lucide-react";

const KonteksDialog = createContext<{ tutup: () => void } | null>(null);

/** Dipakai form di dalam dialog untuk menutup dialog setelah berhasil disimpan. */
export function useTutupDialog() {
  return use(KonteksDialog)?.tutup ?? (() => {});
}

type DialogProps = {
  judul: string;
  children: React.ReactNode;
  /** Teks tombol pemicu. */
  label?: string;
  tampilan?: "ikon" | "tombol" | "utama";
  ikon?: React.ReactNode;
};

/** Dialog modal native (<dialog>): fokus terkunci di dalam dialog dan bisa ditutup dengan Esc. */
export default function Dialog({ judul, children, label = "Ubah", tampilan = "ikon", ikon }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const idJudul = useId();
  const buka = () => ref.current?.showModal();
  const tutup = () => ref.current?.close();

  return (
    <>
      {tampilan === "ikon" ? (
        <button
          type="button"
          onClick={buka}
          aria-label={label}
          title={label}
          className="flex size-9 shrink-0 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
        >
          {ikon ?? <Pencil className="size-4" aria-hidden="true" />}
        </button>
      ) : (
        <button
          type="button"
          onClick={buka}
          className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold ${
            tampilan === "utama"
              ? "bg-brand text-white hover:bg-brand-hover"
              : "border border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50"
          }`}
        >
          {ikon ?? <Pencil className="size-4" aria-hidden="true" />}
          {label}
        </button>
      )}
      <dialog
        ref={ref}
        aria-labelledby={idJudul}
        className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-xl border border-neutral-200 bg-white p-0 shadow-xl backdrop:bg-neutral-900/40"
      >
        <div className="flex items-center justify-between gap-3 border-b border-neutral-100 px-5 py-3.5 sm:px-6">
          <h2 id={idJudul} className="text-[15px] font-semibold text-neutral-900">
            {judul}
          </h2>
          <button
            type="button"
            onClick={tutup}
            aria-label="Tutup"
            className="flex size-9 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
        <div className="px-5 py-5 sm:px-6">
          <KonteksDialog value={{ tutup }}>{children}</KonteksDialog>
        </div>
      </dialog>
    </>
  );
}
