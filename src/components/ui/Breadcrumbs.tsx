import Link from "next/link";
import { ChevronRight, House } from "lucide-react";

export type Remah = { label: string; href?: string };

/** Jejak navigasi, misal: Beranda › Daftar Pengajuan › Detail. Item terakhir adalah halaman saat ini. */
export default function Breadcrumbs({ item }: { item: Remah[] }) {
  const semua: Remah[] = [{ label: "Beranda", href: "/" }, ...item];
  return (
    <nav aria-label="Jejak navigasi" className="min-w-0">
      <ol className="flex flex-wrap items-center gap-1 text-[13px] text-neutral-600">
        {semua.map((r, i) => {
          const terakhir = i === semua.length - 1;
          return (
            <li key={`${r.label}-${i}`} className="flex min-w-0 items-center gap-1">
              {i > 0 && <ChevronRight className="size-3.5 shrink-0 text-neutral-400" aria-hidden="true" />}
              {r.href && !terakhir ? (
                <Link href={r.href} className="inline-flex min-h-8 items-center gap-1 font-medium hover:text-neutral-900">
                  {i === 0 && <House className="size-3.5" aria-hidden="true" />}
                  {r.label}
                </Link>
              ) : (
                <span aria-current={terakhir ? "page" : undefined} className="max-w-[40ch] truncate font-medium text-neutral-900">
                  {r.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
