import { Suspense } from "react";
import type { Metadata } from "next";
import StatusBadge from "@/components/analisis/StatusBadge";
import UploadForm from "@/components/analisis/UploadForm";
import { ambilBatasPengajuan } from "@/server/ajuan";
import { wajibIzin } from "@/server/auth/sesi";
import Breadcrumbs from "@/components/ui/Breadcrumbs";
import { KRITERIA, labelKebutuhan } from "@/lib/kriteria";
import type { StatusRekomendasiAkhir } from "@/lib/rekomendasi-akhir";

export const metadata: Metadata = {
  title: "Pengajuan Baru",
};

const ATURAN: { status: StatusRekomendasiAkhir; syarat: string }[] = [
  { status: "DITERIMA", syarat: "Isi Bab 1 sinkron dengan judul (skor minimal 75, tidak ada kriteria di bawah 50), formula judul lengkap, dan judul belum pernah diteliti." },
  { status: "PERLU_REVISI", syarat: "Isi kurang sinkron (skor 50–74 atau ada kriteria di bawah 50), atau formula judul belum lengkap. Alasannya ditampilkan satu per satu." },
  { status: "DITOLAK", syarat: "Judul sudah pernah diteliti (duplikat), isi tidak sinkron (skor di bawah 50), atau bagian Latar Belakang tidak ditemukan." },
];

async function FormPengajuan() {
  await wajibIzin("pengajuan:buat");
  const { maksJudul } = await ambilBatasPengajuan();
  return <UploadForm maksJudul={maksJudul} />;
}

export default function AnalisisBaruPage() {
  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col gap-2">
        <Breadcrumbs item={[{ label: "Daftar Pengajuan", href: "/pengajuan" }, { label: "Pengajuan Baru" }]} />
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">Pengajuan Baru</h1>
        <p className="max-w-3xl text-[15px] leading-relaxed text-neutral-600">
          Isi data singkat mahasiswa, lalu masukkan 1 sampai 3 judul (batasnya diatur di Pengaturan Syarat). Setiap judul diunggah bersama Bab 1-nya
          dalam format PDF berteks (bukan hasil scan), berisi Bab 1 lengkap atau minimal bagian Latar Belakang.
        </p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100" />}>
          <FormPengajuan />
        </Suspense>

        <aside aria-label="Informasi penilaian" className="flex flex-col gap-4">
          <section className="flex flex-col gap-3.5 rounded-xl border border-neutral-200 bg-white p-5 sm:p-6">
            <h2 className="text-[15px] font-semibold text-neutral-900">Kriteria yang dinilai</h2>
            <ul className="flex flex-col gap-3">
              {KRITERIA.map((kriteria) => (
                <li key={kriteria.kode} className="flex justify-between gap-3">
                  <div className="flex flex-col">
                    <span className="text-sm text-neutral-800">{kriteria.nama}</span>
                    <span className="text-xs text-neutral-600">Butuh: {labelKebutuhan(kriteria)}</span>
                  </div>
                  <span className="text-sm font-semibold text-neutral-600">{kriteria.bobot}%</span>
                </li>
              ))}
            </ul>
            <p className="rounded-lg bg-neutral-50 px-3 py-2.5 text-xs leading-relaxed text-neutral-700">
              Jika suatu bagian tidak ditemukan, kriteria yang membutuhkannya tidak dinilai, dan bobot kriteria
              lainnya dihitung ulang agar totalnya tetap 100%.
            </p>
          </section>

          <section className="flex flex-col gap-3.5 rounded-xl border border-neutral-200 bg-white p-5 sm:p-6">
            <h2 className="text-[15px] font-semibold text-neutral-900">Aturan rekomendasi</h2>
            <ul className="flex flex-col gap-4">
              {ATURAN.map((aturan) => (
                <li key={aturan.status} className="flex flex-col items-start gap-1.5">
                  <StatusBadge status={aturan.status} />
                  <p className="text-[13px] leading-relaxed text-neutral-700">{aturan.syarat}</p>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}