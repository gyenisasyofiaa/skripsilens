"use client";

import { useTransition } from "react";
import { CircleCheck, CircleX, RotateCcw } from "lucide-react";
import { ikutiDataSemuaSyarat, simpanKoreksiSyarat } from "@/app/(dashboard)/analisis/[id]/actions";

type Butir = {
  kode: string;
  label: string;
  keteranganOtomatis: string | null;
  manual: boolean | null;
  terpenuhi: boolean;
  sumber: "DATA" | "MANUAL" | "TIDAK_ADA_DATA";
};

const LABEL_SUMBER: Record<Butir["sumber"], string> = {
  DATA: "Dari data impor",
  MANUAL: "Koreksi Kaprodi",
  TIDAK_ADA_DATA: "Tidak ada data",
};

export default function ChecklistSyarat({
  pengajuanId,
  butir,
  bolehUbah = true,
  adaDataAkademik = false,
}: {
  pengajuanId: string;
  butir: Butir[];
  /** Tombol "Ikuti data semua" hanya berguna bila data impor mahasiswa ini ada. */
  adaDataAkademik?: boolean;
  /** Hanya Kaprodi yang boleh mengoreksi; peran lain melihat saja. */
  bolehUbah?: boolean;
}) {
  const [menyimpan, mulai] = useTransition();

  function ubah(kode: string, nilai: string) {
    const data = new FormData();
    data.set("kode", kode);
    data.set("nilai", nilai);
    mulai(() => simpanKoreksiSyarat(pengajuanId, data));
  }

  const adaKoreksi = butir.some((b) => b.manual !== null);

  return (
    <div className="flex flex-col gap-3">
      {bolehUbah && adaDataAkademik && adaKoreksi && (
        <button
          type="button"
          disabled={menyimpan}
          onClick={() => mulai(() => ikutiDataSemuaSyarat(pengajuanId))}
          className="inline-flex min-h-9 items-center gap-2 self-start rounded-lg border border-neutral-300 bg-white px-3 text-[13px] font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-60"
        >
          <RotateCcw className="size-3.5" aria-hidden="true" />
          Ikuti data semua
        </button>
      )}
      <ul className={`flex flex-col divide-y divide-neutral-100 ${menyimpan ? "opacity-60" : ""}`} aria-busy={menyimpan}>
        {butir.map((b) => (
          <li key={b.kode} className="flex flex-col gap-2 py-3 first:pt-0">
            <div className="flex items-start gap-2.5">
              {b.terpenuhi ? (
                <CircleCheck className="mt-0.5 size-4 shrink-0 text-green-700" aria-label="Terpenuhi" />
              ) : (
                <CircleX className="mt-0.5 size-4 shrink-0 text-red-700" aria-label="Belum terpenuhi" />
              )}
              <div className="flex flex-col">
                <span className="text-sm font-medium text-neutral-900">{b.label}</span>
                <span className="text-xs text-neutral-600">
                  {LABEL_SUMBER[b.sumber]}
                  {b.keteranganOtomatis ? ` · ${b.keteranganOtomatis}` : ""}
                </span>
              </div>
            </div>
            {bolehUbah && (
              <select
                aria-label={`Koreksi ${b.label}`}
                value={b.manual === null ? "ikuti-data" : b.manual ? "ya" : "tidak"}
                disabled={menyimpan}
                onChange={(e) => ubah(b.kode, e.target.value)}
                className="ml-6.5 min-h-9 rounded-lg border border-neutral-300 bg-white px-2 text-[13px]"
              >
                <option value="ikuti-data">Ikuti data</option>
                <option value="ya">Terpenuhi</option>
                <option value="tidak">Belum terpenuhi</option>
              </select>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
