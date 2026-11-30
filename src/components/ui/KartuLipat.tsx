import { ChevronDown } from "lucide-react";

export type NadaRingkasan = "netral" | "baik" | "waspada" | "bahaya";

const WARNA_NADA: Record<NadaRingkasan, string> = {
  netral: "text-neutral-600",
  baik: "text-green-800",
  waspada: "text-amber-800",
  bahaya: "text-red-800",
};

/**
 * Kartu yang bisa dibuka-tutup (native <details>, tanpa JavaScript).
 * Saat tertutup hanya judul dan ringkasan satu baris yang tampil.
 */
export default function KartuLipat({
  judul,
  ringkasan,
  nada = "netral",
  terbuka = false,
  sorot = false,
  aksi,
  children,
}: {
  judul: string;
  ringkasan?: React.ReactNode;
  nada?: NadaRingkasan;
  terbuka?: boolean;
  /** Beri cincin merah bila isinya butuh perhatian. */
  sorot?: boolean;
  /** Elemen kecil di kanan judul (misalnya badge status). */
  aksi?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <details
      open={terbuka}
      className={`group rounded-xl border border-neutral-200 bg-white ${sorot ? "ring-2 ring-red-200" : ""}`}
    >
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-xl px-5 py-4 hover:bg-neutral-50 sm:px-6 [&::-webkit-details-marker]:hidden">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 className="text-[15px] font-semibold text-neutral-900">{judul}</h2>
          {ringkasan && <p className={`text-[13px] leading-snug ${WARNA_NADA[nada]}`}>{ringkasan}</p>}
        </div>
        {aksi}
        <ChevronDown
          className="size-5 shrink-0 text-neutral-500 transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <div className="flex flex-col gap-4 border-t border-neutral-100 px-5 pt-4 pb-5 sm:px-6 sm:pb-6">{children}</div>
    </details>
  );
}
