import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import UploadForm from "@/components/analisis/UploadForm";
import Breadcrumbs from "@/components/ui/Breadcrumbs";
import { bolehUnggahRevisi } from "@/lib/aturan-pengajuan";
import { ambilBatasPengajuan } from "@/server/ajuan";
import { wajibIzin } from "@/server/auth/sesi";
import { prisma } from "@/server/db/client";

export const metadata: Metadata = { title: "Unggah Revisi" };

async function HalamanRevisi({ params }: { params: Promise<{ id: string }> }) {
  await wajibIzin("pengajuan:buat");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [a, { maksPengajuan, maksJudul }] = await Promise.all([
    prisma.ajuan.findUnique({
      where: { id },
      select: {
        namaMahasiswa: true,
        nim: true,
        status: true,
        putaranKe: true,
        judul: {
          where: { arsip: false },
          orderBy: { urutan: "asc" },
          select: { urutan: true, judul: true, keputusan: { select: { keputusan: true, catatan: true } } },
        },
      },
    }),
    ambilBatasPengajuan(),
  ]);
  if (!a) notFound();
  const boleh = bolehUnggahRevisi(a.status, a.putaranKe, maksPengajuan);
  const berikut = a.putaranKe + 1;

  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col gap-2">
        <Breadcrumbs
          item={[
            { label: "Daftar Pengajuan", href: "/pengajuan" },
            { label: a.namaMahasiswa, href: `/pengajuan/${id}` },
            { label: `Pengajuan ke-${berikut}` },
          ]}
        />
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
          Unggah pengajuan ke-{berikut} · {a.namaMahasiswa}
        </h1>
        <p className="max-w-3xl text-[15px] leading-relaxed text-neutral-600">
          Masukkan 1 sampai {maksJudul} judul (hasil perbaikan atau judul baru), masing-masing dengan Bab 1-nya. Id pengajuan tetap sama, dan
          judul pengajuan ke-{a.putaranKe} tetap bisa dilihat di Riwayat pengajuan. Ini pengajuan ke-{berikut} dari maksimal{" "}
          {maksPengajuan}.
        </p>
      </header>
      {boleh ? (
        <div className="max-w-3xl">
          <UploadForm
            maksJudul={maksJudul}
            revisi={{
              ajuanId: id,
              putaranBerikut: berikut,
              judulSebelumnya: a.judul.map((j) => ({
                urutan: j.urutan,
                judul: j.judul,
                keputusan: j.keputusan?.keputusan ?? null,
                catatan: j.keputusan?.catatan ?? null,
              })),
            }}
          />
        </div>
      ) : (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {a.putaranKe >= maksPengajuan
            ? `Batas ${maksPengajuan} kali pengajuan sudah tercapai.`
            : "Pengajuan berikutnya hanya dapat diunggah jika status pengajuan Revisi atau semua judul Ditolak."}{" "}
          <Link href={`/pengajuan/${id}`} className="font-semibold underline">
            Kembali ke pengajuan
          </Link>
        </p>
      )}
    </div>
  );
}

export default function RevisiPage({ params }: PageProps<"/pengajuan/[id]/revisi">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100" />}>
      <HalamanRevisi params={params} />
    </Suspense>
  );
}
