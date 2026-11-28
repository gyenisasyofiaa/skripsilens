import { FileSpreadsheet, FileText } from "lucide-react";
import { buatHref, type ParamDaftar } from "@/lib/daftar";

/**
 * Tautan unduh CSV dan Excel. Filter dan pencarian yang sedang aktif ikut dikirim,
 * jadi file berisi data yang sama dengan yang tampil (tanpa batas halaman).
 */
export default function TombolEkspor({ jenis, param }: { jenis: string; param: ParamDaftar }) {
  const filter = { ...param, halaman: undefined, per: undefined };
  const kelas =
    "inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 text-[13px] font-medium text-neutral-800 hover:bg-neutral-50";
  return (
    <div className="flex flex-wrap gap-2">
      <a href={buatHref(`/api/ekspor/${jenis}`, filter, { format: "xlsx" })} className={kelas} download>
        <FileSpreadsheet className="size-4 text-green-700" aria-hidden="true" />
        Excel
      </a>
      <a href={buatHref(`/api/ekspor/${jenis}`, filter, { format: "csv" })} className={kelas} download>
        <FileText className="size-4 text-neutral-600" aria-hidden="true" />
        CSV
      </a>
    </div>
  );
}
