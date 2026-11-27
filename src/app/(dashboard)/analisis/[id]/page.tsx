import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ChevronLeft, CircleCheck, CircleDashed, FileText } from "lucide-react";
import FormKeputusan from "@/components/analisis/FormKeputusan";
import MuatUlangOtomatis from "@/components/analisis/MuatUlangOtomatis";
import StatusBadge from "@/components/analisis/StatusBadge";
import type { CakupanDokumen, KodeBagian, StatusAnalisis } from "@/generated/prisma/enums";
import { prisma } from "@/server/db/client";
import type { StatusKeputusan } from "@/types/analisis";

export const metadata: Metadata = {
  title: "Detail Analisis",
};

const STATUS_ANALISIS: Record<StatusAnalisis, { label: string; className: string }> = {
  MENUNGGU: { label: "Menunggu analisis", className: "bg-neutral-100 text-neutral-700" },
  DIPROSES: { label: "Sedang dianalisis", className: "bg-blue-100 text-blue-800" },
  SELESAI: { label: "Analisis selesai", className: "bg-green-100 text-green-800" },
  GAGAL: { label: "Analisis gagal", className: "bg-red-100 text-red-800" },
};

const CAKUPAN: Record<CakupanDokumen, { label: string; deskripsi: string }> = {
  BAB1_LENGKAP: {
    label: "Bab 1 lengkap",
    deskripsi: "Latar Belakang, Rumusan Masalah, dan Tujuan ditemukan. Semua kriteria dapat dinilai.",
  },
  LATAR_BELAKANG: {
    label: "Latar Belakang saja",
    deskripsi: "Hanya Latar Belakang yang ditemukan. Kriteria yang butuh bagian lain tidak dinilai.",
  },
};

const URUTAN_BAGIAN: { kode: KodeBagian; label: string }[] = [
  { kode: "LATAR_BELAKANG", label: "Latar Belakang" },
  { kode: "RUMUSAN_MASALAH", label: "Rumusan Masalah" },
  { kode: "TUJUAN", label: "Tujuan Penelitian" },
  { kode: "BATASAN", label: "Batasan Masalah" },
  { kode: "MANFAAT", label: "Manfaat Penelitian" },
];

const KEPUTUSAN: Record<StatusKeputusan, { label: string; className: string }> = {
  MENUNGGU: { label: "Belum diputuskan", className: "text-neutral-600" },
  DISETUJUI: { label: "Disetujui", className: "font-semibold text-green-800" },
  REVISI: { label: "Revisi", className: "font-semibold text-amber-800" },
  DITOLAK: { label: "Ditolak", className: "font-semibold text-red-800" },
};

const formatTanggal = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});

function ambilKutipan(nilai: unknown): string[] {
  if (!Array.isArray(nilai)) return [];
  return nilai.flatMap((item) => {
    if (typeof item === "string") return [item];
    if (item && typeof item === "object" && "teks" in item && typeof item.teks === "string") {
      return [item.teks];
    }
    return [];
  });
}

function warnaSkor(skor: number) {
  if (skor >= 75) return "bg-green-600";
  if (skor >= 50) return "bg-amber-500";
  return "bg-red-600";
}

async function ambilPengajuan(id: string) {
  await connection();

  const pengajuan = await prisma.pengajuan.findUnique({
    where: { id },
    select: {
      namaMahasiswa: true,
      nim: true,
      judul: true,
      pembimbing: true,
      namaFile: true,
      cakupan: true,
      statusAnalisis: true,
      pesanGagal: true,
      skorTotal: true,
      rekomendasi: true,
      dibuatPada: true,
      modelVersi: true,
      promptVersi: true,
      bagianDokumen: { select: { kode: true, isi: true } },
      skorKriteria: {
        orderBy: { bobot: "desc" },
        select: {
          kode: true,
          nama: true,
          bobot: true,
          bobotEfektif: true,
          dinilai: true,
          skor: true,
          kutipan: true,
          saran: true,
        },
      },
      keputusan: { select: { keputusan: true, catatan: true, diputuskanPada: true } },
    },
  });

  if (!pengajuan) notFound();
  return pengajuan;
}

type Pengajuan = Awaited<ReturnType<typeof ambilPengajuan>>;

function Kartu({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-5 sm:p-6">
      <h2 className="text-[15px] font-semibold text-neutral-900">{judul}</h2>
      {children}
    </section>
  );
}

function InfoPengajuan({ p }: { p: Pengajuan }) {
  const status = STATUS_ANALISIS[p.statusAnalisis];
  const info = [
    { label: "Mahasiswa", nilai: `${p.namaMahasiswa} · ${p.nim}` },
    { label: "Calon pembimbing", nilai: p.pembimbing ?? "—" },
    { label: "Diajukan", nilai: formatTanggal.format(p.dibuatPada) },
  ];

  return (
    <header className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <span
          className={`inline-flex self-start rounded-full px-2.5 py-1 text-xs font-semibold ${status.className}`}
        >
          {status.label}
        </span>
        <h1 className="max-w-4xl text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">{p.judul}</h1>
      </div>

      <dl className="grid gap-3 sm:grid-cols-3">
        {info.map((item) => (
          <div key={item.label} className="flex flex-col gap-0.5">
            <dt className="text-xs text-neutral-600">{item.label}</dt>
            <dd className="text-sm font-medium text-neutral-900">{item.nilai}</dd>
          </div>
        ))}
      </dl>

      <p className="inline-flex items-center gap-2 self-start rounded-lg border border-neutral-200 bg-white px-3 py-2 text-[13px] text-neutral-700">
        <FileText className="size-4 shrink-0" aria-hidden="true" />
        <span className="truncate">{p.namaFile}</span>
      </p>

      {p.statusAnalisis === "GAGAL" && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {p.pesanGagal ?? "Analisis gagal diproses."}
        </p>
      )}
    </header>
  );
}

function HasilRingkas({ p }: { p: Pengajuan }) {
  const keputusan = KEPUTUSAN[p.keputusan?.keputusan ?? "MENUNGGU"];

  return (
    <Kartu judul="Hasil analisis">
      {p.skorTotal !== null && p.rekomendasi !== null ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-end justify-between gap-3">
            <p className="text-4xl font-bold text-neutral-900">
              {p.skorTotal}
              <span className="text-base font-normal text-neutral-600">/100</span>
            </p>
            <StatusBadge status={p.rekomendasi} />
          </div>
          <div className="flex flex-col gap-1 border-t border-neutral-100 pt-3">
            <span className="text-xs text-neutral-600">Keputusan Kaprodi</span>
            <span className={`text-sm ${keputusan.className}`}>{keputusan.label}</span>
          </div>
          {p.modelVersi && (
            <p className="text-xs text-neutral-500">
              Dinilai dengan {p.modelVersi} · {p.promptVersi}
            </p>
          )}
        </div>
      ) : (
        <p className="text-sm leading-relaxed text-neutral-600">
          Skor dan rekomendasi akan tampil setelah analisis selesai.
        </p>
      )}
    </Kartu>
  );
}

function CakupanDanBagian({ p }: { p: Pengajuan }) {
  const isiPerKode = new Map(p.bagianDokumen.map((b) => [b.kode, b.isi]));
  const cakupan = p.cakupan ? CAKUPAN[p.cakupan] : null;

  return (
    <Kartu judul="Cakupan dokumen">
      {cakupan ? (
        <div className="flex flex-col gap-1">
          <span className="text-sm font-semibold text-neutral-900">{cakupan.label}</span>
          <p className="text-[13px] leading-relaxed text-neutral-600">{cakupan.deskripsi}</p>
        </div>
      ) : (
        <p className="rounded-lg bg-red-50 px-3 py-2.5 text-[13px] leading-relaxed text-red-800">
          Bagian Latar Belakang tidak ditemukan, sehingga pengajuan otomatis ditolak.
        </p>
      )}

      <ul className="flex flex-col divide-y divide-neutral-100 border-t border-neutral-100">
        {URUTAN_BAGIAN.map(({ kode, label }) => {
          const isi = isiPerKode.get(kode);
          return (
            <li key={kode} className="py-3">
              {isi ? (
                <details className="group">
                  <summary className="flex min-h-8 cursor-pointer list-none items-center gap-2.5 text-sm text-neutral-900">
                    <CircleCheck className="size-4 shrink-0 text-green-700" aria-hidden="true" />
                    <span className="flex-1 font-medium">{label}</span>
                    <span className="text-xs text-neutral-600">
                      {isi.length.toLocaleString("id-ID")} karakter
                    </span>
                    <span className="text-xs font-medium text-brand group-open:hidden">Lihat teks</span>
                    <span className="hidden text-xs font-medium text-brand group-open:inline">Tutup</span>
                  </summary>
                  <p className="mt-2.5 max-h-72 overflow-y-auto rounded-lg bg-neutral-50 p-3 text-[13px] leading-relaxed whitespace-pre-line text-neutral-700">
                    {isi}
                  </p>
                </details>
              ) : (
                <div className="flex min-h-8 items-center gap-2.5 text-sm text-neutral-600">
                  <CircleDashed className="size-4 shrink-0" aria-hidden="true" />
                  <span className="flex-1">{label}</span>
                  <span className="text-xs">Tidak terdeteksi</span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Kartu>
  );
}

function SkorKriteria({ p }: { p: Pengajuan }) {
  if (p.skorKriteria.length === 0) {
    const pesan =
      p.statusAnalisis === "SELESAI"
        ? "Tidak ada kriteria yang dinilai untuk pengajuan ini."
        : "Skor per kriteria akan tampil setelah analisis selesai.";
    return (
      <Kartu judul="Skor per kriteria">
        <p className="rounded-lg border border-dashed border-neutral-300 px-4 py-6 text-center text-sm text-neutral-600">
          {pesan}
        </p>
      </Kartu>
    );
  }

  return (
    <Kartu judul="Skor per kriteria">
      <ul className="flex flex-col gap-5">
        {p.skorKriteria.map((k) => {
          const kutipan = ambilKutipan(k.kutipan);
          const bobot = k.bobotEfektif ?? k.bobot;

          return (
            <li key={k.kode} className="flex flex-col gap-2.5 border-t border-neutral-100 pt-4 first:border-t-0 first:pt-0">
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col">
                  <span className="text-sm font-semibold text-neutral-900">{k.nama}</span>
                  <span className="text-xs text-neutral-600">
                    Bobot {Number.isInteger(bobot) ? bobot : bobot.toFixed(1)}%
                    {k.bobotEfektif !== null && k.bobotEfektif !== k.bobot && ` (semula ${k.bobot}%)`}
                  </span>
                </div>
                {k.dinilai && k.skor !== null ? (
                  <span className="text-sm font-bold text-neutral-900">
                    {k.skor}
                    <span className="font-normal text-neutral-600">/100</span>
                  </span>
                ) : (
                  <span className="text-xs font-medium text-neutral-600">Tidak dinilai</span>
                )}
              </div>

              {k.dinilai && k.skor !== null && (
                <div
                  className="h-1.5 overflow-hidden rounded-full bg-neutral-100"
                  role="meter"
                  aria-label={`Skor ${k.nama}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={k.skor}
                >
                  <div className={`h-full rounded-full ${warnaSkor(k.skor)}`} style={{ width: `${k.skor}%` }} />
                </div>
              )}

              {kutipan.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-neutral-700">Bukti dari dokumen</span>
                  {kutipan.map((teks, index) => (
                    <blockquote
                      key={index}
                      className="border-l-2 border-neutral-300 pl-3 text-[13px] leading-relaxed text-neutral-700 italic"
                    >
                      “{teks}”
                    </blockquote>
                  ))}
                </div>
              )}

              {k.saran && (
                <p className="rounded-lg bg-amber-50 px-3 py-2.5 text-[13px] leading-relaxed text-amber-900">
                  <span className="font-semibold">Saran: </span>
                  {k.saran}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </Kartu>
  );
}

function KartuKeputusan({ id, p }: { id: string; p: Pengajuan }) {
  if (p.statusAnalisis !== "SELESAI") return null;

  return (
    <Kartu judul="Keputusan Kaprodi">
      <p className="text-[13px] leading-relaxed text-neutral-600">
        {p.keputusan
          ? `Terakhir diputuskan ${formatTanggal.format(p.keputusan.diputuskanPada)}. Anda dapat mengubahnya.`
          : "Rekomendasi sistem hanya alat bantu. Tetapkan keputusan resmi di sini."}
      </p>
      <FormKeputusan
        pengajuanId={id}
        keputusan={p.keputusan?.keputusan ?? null}
        catatan={p.keputusan?.catatan ?? null}
      />
    </Kartu>
  );
}

async function DetailPengajuan({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await ambilPengajuan(id);

  return (
    <div className="flex flex-col gap-7">
      <InfoPengajuan p={p} />
      {(p.statusAnalisis === "MENUNGGU" || p.statusAnalisis === "DIPROSES") && <MuatUlangOtomatis />}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <SkorKriteria p={p} />
        <div className="flex flex-col gap-6">
          <HasilRingkas p={p} />
          <KartuKeputusan id={id} p={p} />
          <CakupanDanBagian p={p} />
        </div>
      </div>
    </div>
  );
}

function KerangkaDetail() {
  return (
    <div className="flex flex-col gap-7" aria-hidden="true">
      <div className="flex flex-col gap-3">
        <div className="h-6 w-32 animate-pulse rounded-full bg-neutral-200" />
        <div className="h-9 w-full max-w-2xl animate-pulse rounded-lg bg-neutral-200" />
        <div className="h-5 w-full max-w-md animate-pulse rounded bg-neutral-100" />
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="h-96 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100" />
        <div className="flex flex-col gap-6">
          <div className="h-40 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100" />
          <div className="h-64 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100" />
        </div>
      </div>
    </div>
  );
}

export default function DetailAnalisisPage({ params }: PageProps<"/analisis/[id]">) {
  return (
    <div className="flex flex-col gap-5">
      <Link
        href="/"
        className="inline-flex min-h-8 items-center gap-1.5 self-start text-[13px] font-medium text-neutral-600 hover:text-neutral-900"
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
        Kembali ke Beranda
      </Link>

      <Suspense fallback={<KerangkaDetail />}>
        <DetailPengajuan params={params} />
      </Suspense>
    </div>
  );
}
