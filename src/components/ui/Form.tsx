"use client";

import { useFormStatus } from "react-dom";
import { LoaderCircle } from "lucide-react";

export const kelasInput =
  "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none aria-invalid:border-red-500 disabled:bg-neutral-50";

type KolomProps = {
  label: string;
  name: string;
  galat?: string;
  petunjuk?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "name">;

/** Kolom input dengan label dan pesan galat merah di bawahnya. */
export function Kolom({ label, name, galat, petunjuk, className, ...props }: KolomProps) {
  const idGalat = `${name}-galat`;
  return (
    <label className={`flex flex-col gap-1.5 ${className ?? ""}`}>
      <span className="text-[13px] font-semibold text-neutral-900">{label}</span>
      <input
        name={name}
        aria-invalid={galat ? true : undefined}
        aria-describedby={galat ? idGalat : undefined}
        className={kelasInput}
        {...props}
      />
      {galat ? (
        <span id={idGalat} className="text-xs text-red-700">
          {galat}
        </span>
      ) : (
        petunjuk && <span className="text-xs text-neutral-600">{petunjuk}</span>
      )}
    </label>
  );
}

export function PesanGalat({ galat }: { galat?: string }) {
  return galat ? <span className="text-xs text-red-700">{galat}</span> : null;
}

type TombolKirimProps = {
  children: React.ReactNode;
  memproses?: string;
  varian?: "utama" | "bahaya" | "garis";
  className?: string;
  ikon?: React.ReactNode;
};

const VARIAN = {
  utama: "bg-brand text-white hover:bg-brand-hover",
  bahaya: "bg-red-700 text-white hover:bg-red-800",
  garis: "border border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50",
};

/** Tombol submit yang otomatis menampilkan spinner selama form diproses. */
export function TombolKirim({ children, memproses, varian = "utama", className, ikon }: TombolKirimProps) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-70 ${VARIAN[varian]} ${className ?? ""}`}
    >
      {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : ikon}
      {pending && memproses ? memproses : children}
    </button>
  );
}
