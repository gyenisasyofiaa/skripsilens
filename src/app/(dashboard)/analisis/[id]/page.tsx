import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ChevronDown, CircleCheck, CircleDashed, CircleX, FileText, History, Printer, TriangleAlert } from "lucide-react";
import Breadcrumbs from "@/components/ui/Breadcrumbs";
import KartuLipat, { type NadaRingkasan } from "@/components/ui/KartuLipat";
import { punyaIzin } from "@/lib/izin";
import { wajibIzin } from "@/server/auth/sesi";
import ChecklistSyarat from "@/components/analisis/ChecklistSyarat";
import FormKeputusan from "@/components/analisis/FormKeputusan";
import JejakPenalaran from "@/components/analisis/JejakPenalaran";
import MuatUlangOtomatis from "@/components/analisis/MuatUlangOtomatis";
import StatusBadge from "@/components/analisis/StatusBadge";
import type { CakupanDokumen, StatusAnalisis } from "@/generated/prisma/enums";
import { KRITERIA, LABEL_BAGIAN, URUTAN_BAGIAN, labelKebutuhan } from "@/lib/kriteria";
import KemiripanIsi from "@/components/analisis/KemiripanIsi";
import RiwayatSerupa, { ringkasDuplikasi } from "@/components/analisis/RiwayatSerupa";
import {
  LABEL_KOMPONEN,
  cekDuplikasi,
  cekFormulaJudul,
  tentukanPeminatan,
  type HasilDuplikasi,
  type PeminatanAcuan,
} from "@/lib/rubrik-prodi";
import { prisma } from "@/server/db/client";
import { LABEL_SINKRON } from "@/lib/rekomendasi-akhir";
import { keAmbangDuplikasi } from "@/lib/pakar/fakta";
import { ambilParameterAktif } from "@/server/pakar/fakta";
import { ambilJejakInferensi, type JejakInferensi } from "@/server/pakar/rekomendasi";
import { ambilPeminatanAktif, hitungChecklistSyarat, type ChecklistSyarat as DataChecklist } from "@/server/syarat";
import { hitungKemiripanIsi } from "@/server/syarat/isi";
import { ambilJudulPembanding } from "@/server/syarat/judul";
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

/** Status satu subbab, ambangnya sama dengan warna batang skor. */
function statusSkor(skor: number) {
  if (skor >= 75) return { label: "Sesuai", className: "bg-green-100 text-green-800" };
  if (skor >= 50) return { label: "Cukup", className: "bg-amber-100 text-amber-800" };
  return { label: "Kurang", className: "bg-red-100 text-red-800" };
}

async function ambilPengajuan(id: string) {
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
      ajuanId: true,
      putaran: true,
      urutan: true,
      arsip: true,
      ajuan: { select: { putaranKe: true, judul: { where: { arsip: false }, select: { id: true } } } },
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
      keputusan: {
        select: { keputusan: true, catatan: true, diputuskanPada: true, diputuskanOleh: { select: { nama: true } } },
      },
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

function AksiPengajuan({ id, p }: { id: string; p: Pengajuan }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Link
        href={`/pengajuan/${p.ajuanId}`}
        className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-800 hover:bg-neutral-50"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Semua judul {p.namaMahasiswa}
      </Link>
      {p.statusAnalisis === "SELESAI" && (
        <Link
          href={`/analisis/${id}/cetak`}
          prefetch={false}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-800 hover:bg-neutral-50"
        >
          <Printer className="size-4" aria-hidden="true" />
          Cetak / PDF
        </Link>
      )}
    </div>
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
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${status.className}`}>
            {status.label}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-1 text-xs font-semibold text-violet-800">
            <History className="size-3.5" aria-hidden="true" />
            Judul {p.urutan} · Pengajuan ke-{p.putaran}
            {p.arsip ? " (riwayat)" : ""}
          </span>
        </div>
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

function HasilRingkas({
  p,
  peminatan,
  duplikasi,
  akhir,
}: {
  p: Pengajuan;
  peminatan: PeminatanAcuan[];
  duplikasi: HasilDuplikasi[];
  akhir: JejakInferensi | null;
}) {
  const keputusan = KEPUTUSAN[p.keputusan?.keputusan ?? "MENUNGGU"];
  const formula = cekFormulaJudul(p.judul, peminatan);
  const adaLatarBelakang = p.cakupan !== null;
  const identik = duplikasi.some((d) => d.identik);
  const sangatMirip = duplikasi.some((d) => d.tingkat === "SANGAT_MIRIP");

  return (
    <Kartu judul="Hasil analisis">
      {p.skorTotal !== null && p.rekomendasi !== null && akhir ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-end justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-neutral-600">Skor sinkron judul–isi</span>
              <p className="text-4xl font-bold text-neutral-900">
                {p.skorTotal}
                <span className="text-base font-normal text-neutral-600">/100</span>
              </p>
            </div>
            <div className="flex flex-col items-end gap-1">
              <span className="text-xs text-neutral-600">Rekomendasi sistem pakar</span>
              <StatusBadge status={akhir.kesimpulan} />
            </div>
          </div>
          <dl className="flex flex-col gap-1.5 border-t border-neutral-100 pt-3 text-[13px]">
            <div className="flex justify-between gap-3">
              <dt className="text-neutral-600">Sinkron judul–isi</dt>
              <dd className={`font-semibold ${adaLatarBelakang ? LABEL_SINKRON[p.rekomendasi].className : "text-red-800"}`}>
                {adaLatarBelakang ? `${LABEL_SINKRON[p.rekomendasi].label} (${p.skorTotal}/100)` : "Tidak dinilai"}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-neutral-600">Formula judul</dt>
              <dd className={`font-semibold ${formula.lengkap ? "text-green-800" : "text-amber-800"}`}>
                {formula.komponen.filter((k) => k.ada).length}/4 komponen
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-neutral-600">Duplikasi</dt>
              <dd className={`font-semibold ${identik ? "text-red-800" : sangatMirip ? "text-amber-800" : "text-green-800"}`}>
                {identik ? "Sudah pernah diteliti" : sangatMirip ? "Ada yang sangat mirip" : "Judul baru"}
              </dd>
            </div>
          </dl>
          {akhir.alasan.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-neutral-700">Alasan (aturan yang aktif)</span>
              <ul className="flex flex-col gap-1.5">
                {akhir.alasan.map((a) => (
                  <li
                    key={a.aturan}
                    className={`rounded-lg px-3 py-2 text-xs leading-relaxed ${
                      a.hasil === "DITOLAK"
                        ? "bg-red-50 text-red-900"
                        : a.hasil === "PERLU_REVISI"
                          ? "bg-amber-50 text-amber-900"
                          : "bg-green-50 text-green-900"
                    }`}
                  >
                    <span className="font-semibold">{a.aturan}: </span>
                    {a.penjelasan}
                  </li>
                ))}
              </ul>
            </div>
          )}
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
          {p.statusAnalisis === "SELESAI"
            ? "Sistem pakar belum dijalankan untuk judul ini. Lihat kartu Jejak penalaran."
            : "Skor dan rekomendasi akan tampil setelah analisis selesai."}
        </p>
      )}
    </Kartu>
  );
}

function TeksBagian({ p }: { p: Pengajuan }) {
  const isiPerKode = new Map(p.bagianDokumen.map((b) => [b.kode, b.isi]));
  const terdeteksi = URUTAN_BAGIAN.filter((kode) => isiPerKode.has(kode)).length;

  return (
    <details className="group/teks border-t border-neutral-100 pt-3">
      <summary className="flex min-h-8 cursor-pointer list-none items-center gap-2 text-[13px] font-medium text-neutral-800 [&::-webkit-details-marker]:hidden">
        <FileText className="size-4 shrink-0 text-neutral-500" aria-hidden="true" />
        <span className="flex-1">
          Teks Bab 1 per bagian · {terdeteksi}/{URUTAN_BAGIAN.length} terdeteksi
        </span>
        <ChevronDown className="size-4 shrink-0 text-neutral-500 transition-transform group-open/teks:rotate-180" aria-hidden="true" />
      </summary>
      <ul className="mt-2 flex flex-col divide-y divide-neutral-100">
        {URUTAN_BAGIAN.map((kode) => {
          const label = LABEL_BAGIAN[kode];
          const isi = isiPerKode.get(kode);
          return (
            <li key={kode} className="py-2.5">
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
    </details>
  );
}

/** Sinkron judul–isi per subbab dalam tabel ringkas, digabung dengan cakupan dokumen. */
function SinkronPerSubbab({ p }: { p: Pengajuan }) {
  const judul = "Sinkron judul–isi per subbab Bab 1";
  const cakupan = p.cakupan ? CAKUPAN[p.cakupan] : null;
  const keteranganCakupan = cakupan ? (
    <p className="text-[13px] leading-relaxed text-neutral-600">
      <span className="font-semibold text-neutral-900">{cakupan.label}.</span> {cakupan.deskripsi}
    </p>
  ) : (
    <p className="rounded-lg bg-red-50 px-3 py-2.5 text-[13px] leading-relaxed text-red-800">
      Bagian Latar Belakang tidak ditemukan, sehingga pengajuan otomatis ditolak.
    </p>
  );

  if (p.skorKriteria.length === 0) {
    return (
      <Kartu judul={judul}>
        {p.statusAnalisis === "SELESAI" && keteranganCakupan}
        <p className="rounded-lg border border-dashed border-neutral-300 px-4 py-6 text-center text-sm text-neutral-600">
          {p.statusAnalisis === "SELESAI"
            ? "Tidak ada kriteria yang dinilai untuk pengajuan ini."
            : "Skor per subbab akan tampil setelah analisis selesai."}
        </p>
        {p.bagianDokumen.length > 0 && <TeksBagian p={p} />}
      </Kartu>
    );
  }

  const butuhPerKode = new Map(KRITERIA.map((k) => [k.kode as string, labelKebutuhan(k)]));

  return (
    <Kartu judul={judul}>
      {keteranganCakupan}
      <div className="flex flex-col">
        <div className="hidden grid-cols-[minmax(0,1fr)_4rem_5.5rem_1rem] gap-3 px-2 pb-2 text-xs font-medium text-neutral-500 sm:grid">
          <span>Subbab</span>
          <span className="text-right">Skor</span>
          <span>Status</span>
          <span />
        </div>
        <ul className="flex flex-col divide-y divide-neutral-100 border-y border-neutral-100">
          {p.skorKriteria.map((k) => {
            const kutipan = ambilKutipan(k.kutipan);
            const bobot = k.bobotEfektif ?? k.bobot;
            const dinilai = k.dinilai && k.skor !== null;
            const status = dinilai ? statusSkor(k.skor as number) : null;
            // Subbab dengan skor penuh tidak perlu saran perbaikan.
            const saran = dinilai && k.skor === 100 ? null : k.saran;
            const butuh = butuhPerKode.get(k.kode);

            return (
              <li key={k.kode}>
                <details className="group">
                  <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto_1rem] items-center gap-x-3 gap-y-1 px-2 py-2.5 hover:bg-neutral-50 sm:grid-cols-[minmax(0,1fr)_4rem_5.5rem_1rem] [&::-webkit-details-marker]:hidden">
                    <span className="flex min-w-0 flex-col">
                      <span className="text-sm font-medium text-neutral-900">{k.nama}</span>
                      <span className="text-xs text-neutral-500">
                        Bobot {Number.isInteger(bobot) ? bobot : bobot.toFixed(1)}%
                        {k.bobotEfektif !== null && k.bobotEfektif !== k.bobot && ` (semula ${k.bobot}%)`}
                      </span>
                    </span>
                    <span className="text-right text-sm font-bold text-neutral-900">
                      {dinilai ? (
                        <>
                          {k.skor}
                          <span className="font-normal text-neutral-500">/100</span>
                        </>
                      ) : (
                        <span className="text-xs font-medium text-neutral-500">—</span>
                      )}
                    </span>
                    <span className="col-start-1 row-start-2 sm:col-start-auto sm:row-start-auto">
                      {status ? (
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${status.className}`}>
                          {status.label}
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-semibold text-neutral-600">
                          Tidak dinilai
                        </span>
                      )}
                    </span>
                    <ChevronDown
                      className="col-start-3 row-span-2 row-start-1 size-4 text-neutral-500 transition-transform group-open:rotate-180 sm:col-start-4 sm:row-span-1"
                      aria-hidden="true"
                    />
                  </summary>
                  <div className="flex flex-col gap-2.5 px-2 pt-1 pb-4">
                    {dinilai && (
                      <div
                        className="h-1.5 overflow-hidden rounded-full bg-neutral-100"
                        role="meter"
                        aria-label={`Skor ${k.nama}`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={k.skor as number}
                      >
                        <div className={`h-full rounded-full ${warnaSkor(k.skor as number)}`} style={{ width: `${k.skor}%` }} />
                      </div>
                    )}
                    {butuh && <p className="text-xs text-neutral-600">Dinilai dari {butuh}.</p>}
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
                    {saran && (
                      <p className="rounded-lg bg-amber-50 px-3 py-2.5 text-[13px] leading-relaxed text-amber-900">
                        <span className="font-semibold">Saran: </span>
                        {saran}
                      </p>
                    )}
                    {!kutipan.length && !saran && !butuh && (
                      <p className="text-xs text-neutral-500">Tidak ada catatan untuk subbab ini.</p>
                    )}
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      </div>
      <TeksBagian p={p} />
    </Kartu>
  );
}

function KartuSyarat({ id, checklist, bolehUbah }: { id: string; checklist: DataChecklist; bolehUbah: boolean }) {
  if (!checklist.pengaturan) {
    return (
      <Kartu judul="Syarat akademik">
        <p className="rounded-lg bg-amber-50 px-3 py-2.5 text-[13px] leading-relaxed text-amber-900">
          Belum ada periode syarat yang aktif. Atur di{" "}
          <Link href="/pengaturan" className="font-semibold underline">
            Pengaturan Syarat
          </Link>
          .
        </p>
      </Kartu>
    );
  }

  const { tahunAjaran, semester } = checklist.pengaturan;
  const terpenuhi = checklist.butir.filter((b) => b.terpenuhi).length;
  return (
    // Ringkas satu baris bila semua terpenuhi; rincian (dan koreksi) terbuka otomatis bila ada yang belum.
    <KartuLipat
      judul="Syarat akademik"
      ringkasan={`${terpenuhi}/${checklist.butir.length} terpenuhi${checklist.lengkap ? "" : " · syarat belum lengkap"}`}
      nada={checklist.lengkap ? "baik" : "bahaya"}
      terbuka={!checklist.lengkap}
    >
      <p className="text-xs text-neutral-600">
        Periode {tahunAjaran} {semester === "GANJIL" ? "Ganjil" : "Genap"}
        {checklist.adaDataAkademik ? "" : " · Nomor BP tidak ada di data impor, isi manual."}
      </p>
      <ChecklistSyarat
        pengajuanId={id}
        butir={checklist.butir}
        bolehUbah={bolehUbah}
        adaDataAkademik={checklist.adaDataAkademik}
      />
    </KartuLipat>
  );
}

function KartuRiwayat({ duplikasi, jumlahRepository, jumlahPengajuanLain }: { duplikasi: HasilDuplikasi[]; jumlahRepository: number; jumlahPengajuanLain: number }) {
  const ringkas = ringkasDuplikasi(duplikasi);
  const identik = duplikasi.some((d) => d.identik);
  return (
    <KartuLipat
      judul="Riwayat penelitian serupa"
      ringkasan={ringkas ? `${ringkas.judul} · ${duplikasi.length} judul serupa` : "Belum ada judul serupa"}
      nada={identik ? "bahaya" : duplikasi.some((d) => d.tingkat === "SANGAT_MIRIP") ? "waspada" : ringkas ? "netral" : "baik"}
      sorot={identik}
    >
      <p className="text-[13px] leading-relaxed text-neutral-600">
        Judul dibandingkan dengan{" "}
        <Link href="/judul-terdahulu" className="font-medium text-brand underline">
          {jumlahRepository} judul terdahulu
        </Link>{" "}
        di repository prodi dan {jumlahPengajuanLain} pengajuan lain,
        diurutkan dari yang paling mirip.
      </p>
      <RiwayatSerupa daftar={duplikasi} jumlahRepository={jumlahRepository} />
    </KartuLipat>
  );
}

async function KartuKemiripanIsi({ id }: { id: string }) {
  return <KemiripanIsi data={await hitungKemiripanIsi(id)} />;
}

function KartuRubrikProdi({ p, peminatan, duplikasi }: { p: Pengajuan; peminatan: PeminatanAcuan[]; duplikasi: HasilDuplikasi[] }) {
  const latarBelakang = p.bagianDokumen.find((b) => b.kode === "LATAR_BELAKANG")?.isi ?? null;
  const formula = cekFormulaJudul(p.judul, peminatan);
  const hasilPeminatan = tentukanPeminatan(p.judul, latarBelakang, peminatan);
  const jumlahKomponen = formula.komponen.filter((k) => k.ada).length;
  const nada: NadaRingkasan = formula.lengkap && hasilPeminatan.terpilih ? "netral" : "waspada";

  return (
    <KartuLipat
      judul="Rubrik prodi"
      ringkasan={`Formula judul ${jumlahKomponen}/4 · Peminatan ${hasilPeminatan.terpilih ?? "tidak cocok"} · ${
        duplikasi.length ? `${duplikasi.length} judul serupa` : "tidak ada duplikasi"
      }`}
      nada={nada}
    >
      <div className="flex flex-col gap-2">
        <h3 className="text-[13px] font-semibold text-neutral-900">
          Formula judul{" "}
          <span className={formula.lengkap ? "text-green-800" : "text-amber-800"}>
            ({formula.komponen.filter((k) => k.ada).length}/4 komponen)
          </span>
        </h3>
        <ul className="flex flex-col gap-1.5">
          {formula.komponen.map((k) => (
            <li key={k.kode} className="flex items-start gap-2 text-[13px]">
              {k.ada ? (
                <CircleCheck className="mt-0.5 size-4 shrink-0 text-green-700" aria-label="Ada" />
              ) : (
                <CircleX className="mt-0.5 size-4 shrink-0 text-red-700" aria-label="Tidak ditemukan" />
              )}
              <span>
                <span className="font-medium text-neutral-900">{LABEL_KOMPONEN[k.kode]}</span>
                <span className="text-neutral-600"> · {k.temuan ?? "tidak ditemukan di judul"}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-col gap-1.5 border-t border-neutral-100 pt-3">
        <h3 className="text-[13px] font-semibold text-neutral-900">Peminatan</h3>
        {hasilPeminatan.terpilih ? (
          <p className="text-sm font-semibold text-brand">{hasilPeminatan.terpilih}</p>
        ) : (
          <p className="text-[13px] text-amber-800">
            Tidak cocok dengan peminatan mana pun. Periksa relevansi judul atau tambah kata kunci di Pengaturan.
          </p>
        )}
        {hasilPeminatan.skor
          .filter((s) => s.cocok.length > 0)
          .map((s) => (
            <p key={s.nama} className="text-xs text-neutral-600">
              {s.nama}: {s.cocok.join(", ")}
            </p>
          ))}
      </div>

      <div className="flex flex-col gap-1 border-t border-neutral-100 pt-3">
        <h3 className="text-[13px] font-semibold text-neutral-900">Cek duplikasi</h3>
        <p
          className={`text-[13px] ${
            duplikasi.some((d) => d.identik) ? "text-red-800" : duplikasi.length ? "text-amber-800" : "text-green-800"
          }`}
        >
          {duplikasi.length
            ? `${duplikasi.length} judul serupa ditemukan. Lihat kartu Riwayat penelitian serupa.`
            : "Tidak ada judul terdahulu yang mirip."}
        </p>
      </div>
    </KartuLipat>
  );
}

function KartuKeputusan({
  id,
  p,
  alasanTidakBisaSetuju,
  bolehMemutuskan,
}: {
  id: string;
  p: Pengajuan;
  alasanTidakBisaSetuju: string | null;
  bolehMemutuskan: boolean;
}) {
  if (p.statusAnalisis !== "SELESAI") return null;

  if (!bolehMemutuskan || p.arsip) {
    const k = KEPUTUSAN[p.keputusan?.keputusan ?? "MENUNGGU"];
    return (
      <Kartu judul="Keputusan Kaprodi">
        <p className={`text-sm ${k.className}`}>{k.label}</p>
        {p.keputusan?.catatan && <p className="text-[13px] leading-relaxed text-neutral-700">{p.keputusan.catatan}</p>}
        <p className="text-xs text-neutral-600">
          {p.arsip
            ? `Judul ini dari pengajuan ke-${p.putaran} (riwayat), sehingga keputusannya tidak dapat diubah.`
            : "Keputusan resmi hanya dapat ditetapkan oleh akun Kaprodi."}
        </p>
      </Kartu>
    );
  }

  return (
    <Kartu judul="Keputusan Kaprodi">
      <p className="text-[13px] leading-relaxed text-neutral-600">
        {p.keputusan
          ? `Terakhir diputuskan ${formatTanggal.format(p.keputusan.diputuskanPada)}${
              p.keputusan.diputuskanOleh ? ` oleh ${p.keputusan.diputuskanOleh.nama}` : ""
            }. Anda dapat mengubahnya.`
          : "Rekomendasi sistem hanya alat bantu. Tetapkan keputusan resmi di sini."}
      </p>
      <FormKeputusan
        pengajuanId={id}
        keputusan={p.keputusan?.keputusan ?? null}
        catatan={p.keputusan?.catatan ?? null}
        alasanTidakBisaSetuju={alasanTidakBisaSetuju}
      />
    </Kartu>
  );
}

async function DetailPengajuan({ params }: { params: Promise<{ id: string }> }) {
  const pengguna = await wajibIzin("pengajuan:lihat");
  const { id } = await params;
  // ID bukan UUID (misal URL diketik salah) langsung ke halaman 404, tanpa query ke database.
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const p = await ambilPengajuan(id);
  const [checklist, peminatan, pembanding, jumlahRepository, disetujuiLain, parameter, jejak] = await Promise.all([
    hitungChecklistSyarat(id),
    ambilPeminatanAktif(),
    // Judul lain dalam pengajuan yang sama (termasuk riwayatnya) tidak dianggap duplikat.
    ambilJudulPembanding(p.ajuanId),
    prisma.judulTerdahulu.count(),
    prisma.pengajuan.findFirst({
      where: { ajuanId: p.ajuanId, arsip: false, id: { not: id }, keputusan: { is: { keputusan: "DISETUJUI" } } },
      select: { urutan: true },
    }),
    ambilParameterAktif(),
    ambilJejakInferensi(id),
  ]);
  const duplikasi = cekDuplikasi(p.judul, pembanding, peminatan, 5, keAmbangDuplikasi(parameter));
  const identik = duplikasi.find((d) => d.identik);
  const alasanTidakBisaSetuju = disetujuiLain
    ? `Judul ${disetujuiLain.urutan} sudah disetujui (hanya satu judul per pengajuan).`
    : checklist.lengkap
      ? null
      : "syarat akademik belum lengkap.";

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-4">
        <Breadcrumbs
          item={[
            { label: "Daftar Pengajuan", href: "/pengajuan" },
            { label: p.namaMahasiswa, href: `/pengajuan/${p.ajuanId}` },
            { label: p.arsip ? `Pengajuan ke-${p.putaran} · Judul ${p.urutan}` : `Judul ${p.urutan}` },
          ]}
        />
        <InfoPengajuan p={p} />
        <AksiPengajuan id={id} p={p} />
      </div>
      {identik && (
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <span className="font-semibold">Judul ini sudah pernah diteliti.</span> {identik.judul} ({identik.asal}).
          </span>
        </p>
      )}
      {p.arsip && (
        <p className="flex items-start gap-2 rounded-lg border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-900">
          <History className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            Ini judul dari <span className="font-semibold">pengajuan ke-{p.putaran}</span> (riwayat, hanya-baca). Mahasiswa sudah
            mengunggah pengajuan ke-{p.ajuan.putaranKe}.{" "}
            <Link href={`/pengajuan/${p.ajuanId}`} className="font-semibold underline">
              Lihat pengajuan terbaru
            </Link>
          </span>
        </p>
      )}
      {(p.statusAnalisis === "MENUNGGU" || p.statusAnalisis === "DIPROSES") && <MuatUlangOtomatis />}
      {/* Hasil dan keputusan di atas (juga di HP), rincian di bawah dalam kartu yang bisa dibuka-tutup. */}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-6">
          <HasilRingkas p={p} peminatan={peminatan} duplikasi={duplikasi} akhir={jejak} />
          <KartuSyarat id={id} checklist={checklist} bolehUbah={punyaIzin(pengguna.peran, "syarat:koreksi")} />
        </div>
        <KartuKeputusan
          id={id}
          p={p}
          alasanTidakBisaSetuju={alasanTidakBisaSetuju}
          bolehMemutuskan={punyaIzin(pengguna.peran, "keputusan:tetapkan")}
        />
      </div>
      <div className="flex flex-col gap-4">
        <SinkronPerSubbab p={p} />
        <KartuRiwayat
          duplikasi={duplikasi}
          jumlahRepository={jumlahRepository}
          jumlahPengajuanLain={pembanding.length - jumlahRepository}
        />
        <Suspense fallback={<div className="h-16 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100" />}>
          <KartuKemiripanIsi id={id} />
        </Suspense>
        <KartuRubrikProdi p={p} peminatan={peminatan} duplikasi={duplikasi} />
        {/* Jejak penalaran paling bawah supaya hasil analisis terbaca lebih dulu. */}
        <JejakPenalaran
          pengajuanId={id}
          jejak={jejak}
          selesai={p.statusAnalisis === "SELESAI"}
          arsip={p.arsip}
          bolehJalankan={punyaIzin(pengguna.peran, "pengajuan:ubah")}
        />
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
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="h-64 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100" />
        <div className="h-64 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100" />
      </div>
      <div className="h-96 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100" />
    </div>
  );
}

export default function DetailAnalisisPage({ params }: PageProps<"/analisis/[id]">) {
  return (
    <Suspense fallback={<KerangkaDetail />}>
      <DetailPengajuan params={params} />
    </Suspense>
  );
}
