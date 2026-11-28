import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PILIHAN_PER_HALAMAN, buatHref, type ParamDaftar } from "@/lib/daftar";

type PaginasiProps = {
  dasar: string;
  param: ParamDaftar;
  halaman: number;
  per: number;
  total: number;
};

/** Nomor halaman yang ditampilkan: 1 … 4 5 6 … 20 */
function nomorTampil(halaman: number, jumlah: number): (number | "…")[] {
  const set = new Set([1, jumlah, halaman - 1, halaman, halaman + 1].filter((n) => n >= 1 && n <= jumlah));
  const urut = [...set].sort((a, b) => a - b);
  return urut.flatMap((n, i) => (i > 0 && n - urut[i - 1] > 1 ? (["…", n] as const) : [n]));
}

export default function Paginasi({ dasar, param, halaman, per, total }: PaginasiProps) {
  const jumlah = Math.max(1, Math.ceil(total / per));
  const dari = total === 0 ? 0 : (halaman - 1) * per + 1;
  const sampai = Math.min(total, halaman * per);
  const href = (h: number) => buatHref(dasar, param, { halaman: h > 1 ? String(h) : undefined });
  const kelas =
    "flex min-h-9 min-w-9 items-center justify-center rounded-lg border px-2 text-[13px] font-medium";

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-neutral-600">
        <span aria-live="polite">
          Menampilkan {dari}–{sampai} dari {total.toLocaleString("id-ID")} data
        </span>
        <span className="flex items-center gap-1">
          Per halaman:
          {PILIHAN_PER_HALAMAN.map((n) => (
            <Link
              key={n}
              href={buatHref(dasar, param, { per: n === PILIHAN_PER_HALAMAN[0] ? undefined : String(n), halaman: undefined })}
              aria-current={n === per ? "true" : undefined}
              scroll={false}
              className={`rounded px-1.5 py-0.5 ${n === per ? "bg-neutral-200 font-semibold text-neutral-900" : "hover:text-neutral-900"}`}
            >
              {n}
            </Link>
          ))}
        </span>
      </div>

      {jumlah > 1 && (
        <nav aria-label="Halaman" className="flex flex-wrap items-center gap-1">
          {halaman > 1 ? (
            <Link href={href(halaman - 1)} scroll={false} className={`${kelas} border-neutral-300 text-neutral-700 hover:bg-neutral-50`} aria-label="Halaman sebelumnya">
              <ChevronLeft className="size-4" aria-hidden="true" />
            </Link>
          ) : (
            <span className={`${kelas} border-neutral-200 text-neutral-300`} aria-hidden="true">
              <ChevronLeft className="size-4" />
            </span>
          )}
          {nomorTampil(halaman, jumlah).map((n, i) =>
            n === "…" ? (
              <span key={`e${i}`} className="px-1 text-neutral-500">
                …
              </span>
            ) : (
              <Link
                key={n}
                href={href(n)}
                scroll={false}
                aria-current={n === halaman ? "page" : undefined}
                className={`${kelas} ${n === halaman ? "border-brand bg-brand text-white" : "border-neutral-300 text-neutral-700 hover:bg-neutral-50"}`}
              >
                {n}
              </Link>
            ),
          )}
          {halaman < jumlah ? (
            <Link href={href(halaman + 1)} scroll={false} className={`${kelas} border-neutral-300 text-neutral-700 hover:bg-neutral-50`} aria-label="Halaman berikutnya">
              <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          ) : (
            <span className={`${kelas} border-neutral-200 text-neutral-300`} aria-hidden="true">
              <ChevronRight className="size-4" />
            </span>
          )}
        </nav>
      )}
    </div>
  );
}
