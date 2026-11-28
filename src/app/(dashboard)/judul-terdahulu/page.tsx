import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Download } from "lucide-react";
import FormImpor from "@/components/impor/FormImpor";
import DaftarJudul from "@/components/judul/DaftarJudul";
import FormTambahJudul from "@/components/judul/FormTambahJudul";
import { prisma } from "@/server/db/client";
import { ambilPeminatanAktif } from "@/server/syarat";
import {
  hapusJudulTerdahulu,
  hapusSemuaJudulTerdahulu,
  imporJudulTerdahulu,
  tambahJudulTerdahulu,
} from "./actions";

export const metadata: Metadata = {
  title: "Judul Terdahulu",
};

function Kartu({ judul, aksi, children }: { judul: string; aksi?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-neutral-900">{judul}</h2>
        {aksi}
      </div>
      {children}
    </section>
  );
}

async function IsiJudulTerdahulu() {
  await connection();

  const [daftar, peminatanAktif] = await Promise.all([
    prisma.judulTerdahulu.findMany({
      orderBy: [{ dibuatPada: "desc" }, { judul: "asc" }],
      // Nama dan Nomor BP sengaja tidak diambil: halaman ini hanya untuk cek kebaruan judul.
      select: { id: true, judul: true, peminatan: true, status: true, tahun: true },
    }),
    ambilPeminatanAktif(),
  ]);

  const opsiPeminatan = [
    ...new Set([...peminatanAktif.map((p) => p.nama), ...daftar.flatMap((j) => (j.peminatan ? [j.peminatan] : []))]),
  ].sort();

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Kartu
        judul="Daftar judul"
        aksi={
          daftar.length > 0 && (
            <form action={hapusSemuaJudulTerdahulu}>
              <button type="submit" className="text-xs font-medium text-red-700 hover:underline">
                Hapus semua
              </button>
            </form>
          )
        }
      >
        <DaftarJudul daftar={daftar} hapus={hapusJudulTerdahulu} />
      </Kartu>

      <div className="flex flex-col gap-6">
        <Kartu judul="Tambah satu judul">
          <FormTambahJudul aksi={tambahJudulTerdahulu} peminatan={opsiPeminatan} />
        </Kartu>
        <Kartu judul="Impor dari CSV">
          <p className="text-[13px] leading-relaxed text-neutral-600">
            Kolom: <code>judul</code> (wajib), <code>peminatan, status, tahun</code>. Judul yang sudah ada dilewati.
          </p>
          <a
            href="/templat/judul-terdahulu.csv"
            download
            className="inline-flex min-h-9 items-center gap-1.5 self-start text-[13px] font-medium text-brand hover:underline"
          >
            <Download className="size-4" aria-hidden="true" />
            Unduh templat CSV
          </a>
          <FormImpor aksi={imporJudulTerdahulu} label="File CSV" />
        </Kartu>
      </div>
    </div>
  );
}

export default function JudulTerdahuluPage() {
  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">Judul Terdahulu</h1>
        <p className="max-w-3xl text-[15px] leading-relaxed text-neutral-600">
          Daftar judul skripsi yang sudah pernah diteliti di prodi. Setiap pengajuan baru dibandingkan dengan daftar ini
          dan dengan pengajuan lain di SkripsiLens untuk cek duplikasi.
        </p>
      </header>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100" />}>
        <IsiJudulTerdahulu />
      </Suspense>
    </div>
  );
}
