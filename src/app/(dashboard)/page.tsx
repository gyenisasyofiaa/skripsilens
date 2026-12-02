import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import StatusBadge from "@/components/analisis/StatusBadge";
import KeadaanKosong from "@/components/ui/KeadaanKosong";
import { wajibMasuk } from "@/server/auth/sesi";
import { prisma } from "@/server/db/client";
import { LABEL_SINKRON } from "@/lib/rekomendasi-akhir";
import { hitungRekomendasiAkhir } from "@/server/pakar/rekomendasi";
import type { RingkasanPengajuan, StatusKeputusan } from "@/types/analisis";
import Tooltip from "@/components/ui/Tooltip";

export const metadata: Metadata = {
  title: "Beranda",
};

const JUMLAH_TERBARU = 10;

const KEPUTUSAN_STYLE: Record<StatusKeputusan, { label: string; className: string }> = {
  MENUNGGU: { label: "Menunggu", className: "text-neutral-600" },
  DISETUJUI: { label: "Disetujui", className: "font-medium text-green-800" },
  REVISI: { label: "Revisi", className: "font-medium text-amber-800" },
  DITOLAK: { label: "Ditolak", className: "font-medium text-red-800" },
};

const LANGKAH_PANDUAN = [
  {
    judul: "Isi data & unggah Bab 1",
    deskripsi: "Masukkan nama, NIM, dan judul yang diajukan, lalu unggah Bab 1 dalam format PDF.",
  },
  {
    judul: "Sistem menganalisis",
    deskripsi: "Teks dipotong per subbab, dinilai per kriteria, dan setiap kutipan bukti dicocokkan ulang dengan isi dokumen.",
  },
  {
    judul: "Tinjau & putuskan",
    deskripsi: "Baca skor, bukti, dan saran. Rekomendasi hanya alat bantu; keputusan resmi tetap Anda tetapkan dengan satu klik.",
  },
];

const KOLOM_TABEL = ["No", "Mahasiswa", "Judul", "Sinkron judul–isi", "Rekomendasi akhir", "Keputusan"];

function TandaDuplikat() {
  return (
    <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">
      Sudah pernah diteliti
    </span>
  );
}

async function Sapaan() {
  const { nama } = await wajibMasuk();
  return <>Selamat datang, {nama}</>;
}

const KELAS_KARTU =
  "group flex flex-col gap-2 rounded-xl border border-neutral-200 bg-white p-4 transition hover:border-brand/40 hover:bg-neutral-50/60 hover:shadow-sm focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none sm:p-5";

const KELAS_ANGKA =
  "relative -mx-1 rounded-md px-1 underline-offset-4 hover:bg-amber-50 hover:underline focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none";

function PanahKartu() {
  return (
    <ArrowRight
      className="size-4 shrink-0 text-neutral-400 transition group-hover:translate-x-0.5 group-hover:text-brand"
      aria-hidden="true"
    />
  );
}

async function KartuRingkasan() {
  await wajibMasuk();

  const [total, menunggu, selesai] = await Promise.all([
    prisma.ajuan.count(),
    prisma.pengajuan.count({
      where: { arsip: false, statusAnalisis: "SELESAI", keputusan: { is: null } },
    }),
    prisma.pengajuan.findMany({
      where: { arsip: false, statusAnalisis: "SELESAI", rekomendasi: { not: null } },
      select: { id: true, ajuanId: true, judul: true, rekomendasi: true },
    }),
  ]);

  const akhir = [
    ...(
      await hitungRekomendasiAkhir(
        selesai.flatMap((p) => (p.rekomendasi ? [{ ...p, rekomendasi: p.rekomendasi }] : [])),
      )
    ).values(),
  ];
  const jumlah = (status: string) => akhir.filter((a) => a.status === status).length;

  const ringkasan = [
    { label: "Total pengajuan", nilai: total, className: "text-neutral-900", href: "/pengajuan" },
    {
      label: "Menunggu keputusan",
      nilai: menunggu,
      className: "text-neutral-900",
      href: "/pengajuan?keputusan=MENUNGGU",
    },
    {
      label: "Rekomendasi diterima",
      nilai: jumlah("DITERIMA"),
      className: "text-green-800",
      href: "/pengajuan?rekomendasi=DITERIMA",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {ringkasan.map((item) => (
        <Link
          key={item.label}
          href={item.href}
          aria-label={`${item.label}: ${item.nilai}. Buka Daftar Pengajuan`}
          className={KELAS_KARTU}
        >
          <span className="flex items-start justify-between gap-2 text-[13px] text-neutral-600">
            {item.label}
            <PanahKartu />
          </span>
          <span className={`text-2xl font-bold sm:text-3xl ${item.className}`}>{item.nilai}</span>
        </Link>
      ))}

      {/* Seluruh kartu membuka gabungan perlu revisi + ditolak; angka masing-masing membuka filternya sendiri. */}
      <div className={`relative ${KELAS_KARTU}`}>
        <Link
          href="/pengajuan?rekomendasi=PERLU_REVISI_DITOLAK"
          aria-label={`Perlu revisi atau ditolak: ${jumlah("PERLU_REVISI") + jumlah("DITOLAK")}. Buka Daftar Pengajuan`}
          className="absolute inset-0 rounded-xl focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none"
        />
        <span className="pointer-events-none flex items-start justify-between gap-2 text-[13px] text-neutral-600">
          Perlu revisi / ditolak
          <PanahKartu />
        </span>
        <span className="flex items-baseline gap-1.5 text-2xl font-bold text-amber-800 sm:text-3xl">
          <Link
            href="/pengajuan?rekomendasi=PERLU_REVISI"
            title="Lihat yang perlu revisi"
            aria-label={`Perlu revisi: ${jumlah("PERLU_REVISI")}`}
            className={KELAS_ANGKA}
          >
            {jumlah("PERLU_REVISI")}
          </Link>
          <span className="pointer-events-none" aria-hidden="true">
            /
          </span>
          <Link
            href="/pengajuan?rekomendasi=DITOLAK"
            title="Lihat yang ditolak"
            aria-label={`Ditolak: ${jumlah("DITOLAK")}`}
            className={KELAS_ANGKA}
          >
            {jumlah("DITOLAK")}
          </Link>
        </span>
      </div>
    </div>
  );
}

function KerangkaRingkasan() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" aria-hidden="true">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="h-24 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100 sm:h-28" />
      ))}
    </div>
  );
}

async function DaftarTerbaru() {
  await wajibMasuk();

  const terbaru = await prisma.pengajuan.findMany({
    where: { arsip: false, statusAnalisis: "SELESAI" },
    orderBy: { dibuatPada: "desc" },
    take: JUMLAH_TERBARU,
    select: {
      id: true,
      ajuanId: true,
      namaMahasiswa: true,
      nim: true,
      judul: true,
      skorTotal: true,
      rekomendasi: true,
      keputusan: { select: { keputusan: true } },
    },
  });

  const akhir = await hitungRekomendasiAkhir(
    terbaru.flatMap((p) => (p.rekomendasi ? [{ id: p.id, ajuanId: p.ajuanId, judul: p.judul, rekomendasi: p.rekomendasi }] : [])),
  );

  const daftar: RingkasanPengajuan[] = terbaru.flatMap((p) =>
    p.skorTotal !== null && p.rekomendasi !== null
      ? [
          {
            id: p.id,
            namaMahasiswa: p.namaMahasiswa,
            nim: p.nim,
            judul: p.judul,
            skorTotal: p.skorTotal,
            rekomendasi: p.rekomendasi,
            rekomendasiAkhir: akhir.get(p.id)?.status ?? "DITOLAK",
            duplikat: akhir.get(p.id)?.duplikat ?? false,
            keputusan: p.keputusan?.keputusan ?? "MENUNGGU",
          },
        ]
      : [],
  );

  if (daftar.length === 0) {
    return (
      <KeadaanKosong
        judul="Belum ada pengajuan"
        pesan="Pengajuan yang selesai dianalisis akan tampil di sini."
        aksi={
          <Link href="/analisis/baru" className="text-sm font-semibold text-brand hover:underline">
            Buat analisis baru
          </Link>
        }
      />
    );
  }

  return (
    <>
      <ul className="flex flex-col gap-3 md:hidden">
        {daftar.map((p, i) => (
          <li key={p.id} className="flex flex-col gap-2.5 rounded-xl border border-neutral-200 bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Link href={`/analisis/${p.id}`} className="text-sm font-semibold text-neutral-900 hover:text-brand">
                  <span className="font-normal text-neutral-500 tabular-nums">{i + 1}. </span>
                  {p.namaMahasiswa}
                </Link>
                <p className="text-xs text-neutral-600">{p.nim}</p>
              </div>
              <span className="text-right text-sm font-bold text-neutral-900">
                {p.skorTotal}
                <span className="font-normal text-neutral-600">/100</span>
                <span className={`block text-xs font-medium ${LABEL_SINKRON[p.rekomendasi].className}`}>
                  {LABEL_SINKRON[p.rekomendasi].label}
                </span>
              </span>
            </div>
            <p className="text-[13px] leading-relaxed text-neutral-700">{p.judul}</p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex flex-wrap items-center gap-2">
                <StatusBadge status={p.rekomendasiAkhir} />
                {p.duplikat && <TandaDuplikat />}
              </span>
              <span className={`text-xs ${KEPUTUSAN_STYLE[p.keputusan].className}`}>
                Keputusan: {KEPUTUSAN_STYLE[p.keputusan].label}
              </span>
            </div>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto rounded-xl border border-neutral-200 bg-white md:block">
        <table className="w-full min-w-180 text-left text-sm">
          <thead className="bg-neutral-50">
            <tr>
              {KOLOM_TABEL.map((kolom) => (
                <th
                  key={kolom}
                  scope="col"
                  className={`border-b border-neutral-200 py-3 text-xs font-semibold text-neutral-600 ${kolom === "No" ? "w-12 pr-0 pl-4" : "px-4"}`}
                >
                  {kolom}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {daftar.map((p, i) => (
              <tr key={p.id}>
                <td className="py-3.5 pr-0 pl-4 align-top text-neutral-500 tabular-nums">{i + 1}</td>
                <td className="px-4 py-3.5 align-top">
                  <Link href={`/analisis/${p.id}`} className="font-semibold text-neutral-900 hover:text-brand">
                    {p.namaMahasiswa}
                  </Link>
                  <p className="text-xs text-neutral-600">{p.nim}</p>
                </td>
                <td className="max-w-sm px-4 py-3.5 align-top text-neutral-700">{p.judul}</td>
                <td className="px-4 py-3.5 align-top">
                  <p className="font-semibold text-neutral-900">{p.skorTotal}</p>
                  <p className={`text-xs ${LABEL_SINKRON[p.rekomendasi].className}`}>
                    {LABEL_SINKRON[p.rekomendasi].label}
                  </p>
                </td>
                <td className="px-4 py-3.5 align-top">
                  <div className="flex flex-col items-start gap-1.5">
                    <StatusBadge status={p.rekomendasiAkhir} />
                    {p.duplikat && <TandaDuplikat />}
                  </div>
                </td>
                <td className={`px-4 py-3.5 align-top ${KEPUTUSAN_STYLE[p.keputusan].className}`}>
                  {KEPUTUSAN_STYLE[p.keputusan].label}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function KerangkaDaftar() {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className="h-20 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100" />
      ))}
    </div>
  );
}

export default function BerandaPage() {
  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
          <Tooltip teks="Pantau pengajuan judul skripsi dan tinjau rekomendasi sistem sebelum memutuskan.">
            <Suspense fallback="Selamat datang">
              <Sapaan />
            </Suspense>
          </Tooltip>
        </h1>
      </header>

      <section id="ringkasan" aria-labelledby="ringkasan-title" className="flex flex-col gap-4">
        <h2 id="ringkasan-title" className="text-lg font-semibold text-neutral-900">
          Ringkasan
        </h2>
        <Suspense fallback={<KerangkaRingkasan />}>
          <KartuRingkasan />
        </Suspense>
      </section>

      <section id="terbaru" aria-labelledby="terbaru-title" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="terbaru-title" className="text-lg font-semibold text-neutral-900">
            Pengajuan Terbaru
          </h2>
          <Link
            href="/pengajuan"
            className="inline-flex min-h-9 items-center gap-1.5 text-[13px] font-semibold text-brand hover:underline"
          >
            Lihat semua
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
        <Suspense fallback={<KerangkaDaftar />}>
          <DaftarTerbaru />
        </Suspense>
      </section>

      <section id="panduan" aria-labelledby="panduan-title" className="flex flex-col gap-4">
        <h2 id="panduan-title" className="text-lg font-semibold text-neutral-900">
          Panduan
        </h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {LANGKAH_PANDUAN.map((langkah, index) => (
            <li
              key={langkah.judul}
              className="flex flex-col gap-2.5 rounded-xl border border-neutral-200 bg-white p-5"
            >
              <span className="flex size-8 items-center justify-center rounded-full bg-neutral-100 text-sm font-bold text-neutral-900">
                {index + 1}
              </span>
              <h3 className="text-[15px] font-semibold text-neutral-900">{langkah.judul}</h3>
              <p className="text-sm leading-relaxed text-neutral-600">{langkah.deskripsi}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}