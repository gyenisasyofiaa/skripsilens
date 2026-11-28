import type { Metadata } from "next";
import Link from "next/link";
import { ShieldX } from "lucide-react";

export const metadata: Metadata = { title: "Akses Ditolak" };

export default function AksesDitolakPage() {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-amber-100 text-amber-800">
        <ShieldX className="size-7" aria-hidden="true" />
      </span>
      <p className="text-sm font-semibold text-amber-800">403 · Akses ditolak</p>
      <h1 className="text-2xl font-bold tracking-tight text-neutral-900">Halaman ini bukan untuk peran Anda</h1>
      <p className="max-w-md text-[15px] leading-relaxed text-neutral-600">
        Menu ini hanya untuk peran tertentu, misalnya Kelola Pengguna untuk Admin dan Pengaturan Syarat untuk Kaprodi.
        Hubungi Admin prodi jika Anda memerlukan akses.
      </p>
      <Link href="/" className="mt-2 inline-flex min-h-10 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover">
        Kembali ke Beranda
      </Link>
    </div>
  );
}
