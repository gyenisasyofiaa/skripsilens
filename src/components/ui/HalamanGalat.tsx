import Link from "next/link";
import { FileQuestion, ServerCrash } from "lucide-react";

type HalamanGalatProps = {
  kode: "404" | "500";
  judul: string;
  pesan: string;
  aksi?: React.ReactNode;
  rujukan?: string;
};

/** Tampilan bersama halaman 404 (tidak ditemukan) dan 500 (galat server). */
export default function HalamanGalat({ kode, judul, pesan, aksi, rujukan }: HalamanGalatProps) {
  const Ikon = kode === "404" ? FileQuestion : ServerCrash;
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-16 text-center">
      <span
        className={`flex size-14 items-center justify-center rounded-full ${
          kode === "404" ? "bg-blue-50 text-brand" : "bg-red-50 text-red-700"
        }`}
      >
        <Ikon className="size-7" aria-hidden="true" />
      </span>
      <p className={`text-sm font-semibold ${kode === "404" ? "text-brand" : "text-red-700"}`}>{kode}</p>
      <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">{judul}</h1>
      <p className="max-w-md text-[15px] leading-relaxed text-neutral-600">{pesan}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        {aksi}
        <Link
          href="/"
          className="inline-flex min-h-10 items-center rounded-lg border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-800 hover:bg-neutral-50"
        >
          Ke Beranda
        </Link>
      </div>
      {rujukan && <p className="mt-4 text-xs text-neutral-500">Kode rujukan: {rujukan}</p>}
    </div>
  );
}
