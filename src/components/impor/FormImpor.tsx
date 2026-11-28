"use client";

import { useActionState } from "react";
import { CircleCheck, LoaderCircle, Upload } from "lucide-react";
import { useToastHasil } from "@/components/ui/Toast";
import type { StateImpor } from "@/types/impor";

type FormImporProps = {
  aksi: (s: StateImpor, data: FormData) => Promise<StateImpor>;
  label: string;
  periode?: { id: string; label: string; aktif: boolean }[];
};

export default function FormImpor({ aksi, label, periode }: FormImporProps) {
  const [state, kirim, mengimpor] = useActionState(aksi, { status: "awal" });
  useToastHasil(state);

  return (
    <form action={kirim} className="flex flex-col gap-3">
      {periode && (
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-neutral-900">Periode</span>
          <select
            name="pengaturanId"
            defaultValue={periode.find((p) => p.aktif)?.id ?? periode[0]?.id}
            className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
          >
            {periode.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
                {p.aktif ? " (aktif)" : ""}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-semibold text-neutral-900">{label}</span>
        <input
          type="file"
          name="berkas"
          accept=".csv,text/csv"
          required
          className="text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-neutral-100 file:px-3 file:py-2 file:text-sm file:font-medium"
        />
      </label>

      {state.status === "gagal" && state.pesan && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800">
          {state.pesan}
        </p>
      )}
      {state.status === "berhasil" && !mengimpor && (
        <p role="status" className="flex items-center gap-2 text-sm text-green-800">
          <CircleCheck className="size-4" aria-hidden="true" />
          {state.pesan}
        </p>
      )}
      {state.galat && state.galat.length > 0 && (
        <ul className="list-disc rounded-lg bg-amber-50 py-2 pr-3 pl-7 text-xs leading-relaxed text-amber-900">
          {state.galat.map((g) => (
            <li key={g}>{g}</li>
          ))}
        </ul>
      )}

      <button
        type="submit"
        disabled={mengimpor}
        className="flex min-h-10 items-center justify-center gap-2 self-start rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-70"
      >
        {mengimpor ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Upload className="size-4" aria-hidden="true" />}
        {mengimpor ? "Mengimpor..." : "Impor"}
      </button>
    </form>
  );
}
