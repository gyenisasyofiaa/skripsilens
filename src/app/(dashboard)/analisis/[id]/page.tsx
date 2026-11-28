import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CircleCheck, CircleDashed, CircleX, FileText, History, Lock, Printer, TriangleAlert, Upload } from "lucide-react";
import FormUbahPengajuan from "@/components/pengajuan/FormUbahPengajuan";
import FormUnggahRevisi from "@/components/pengajuan/FormUnggahRevisi";
import RiwayatVersi, { bacaSkorArsip, type ItemVersi } from "@/components/pengajuan/RiwayatVersi";
import { MAKS_PENGAJUAN_DEFAULT, bolehDihapus, bolehDiubah, bolehUnggahRevisi, labelVersi } from "@/lib/aturan-pengajuan";
import Breadcrumbs from "@/components/ui/Breadcrumbs";
import Dialog from "@/components/ui/Dialog";
import TombolHapus from "@/components/ui/TombolHapus";
import { punyaIzin, type Peran } from "@/lib/izin";
import { wajibIzin } from "@/server/auth/sesi";
import { hapusPengajuan } from "@/app/(dashboard)/pengajuan/actions";
import ChecklistSyarat from "@/components/analisis/ChecklistSyarat";
import FormKeputusan from "@/components/analisis/FormKeputusan";
import MuatUlangOtomatis from "@/components/analisis/MuatUlangOtomatis";
import StatusBadge from "@/components/analisis/StatusBadge";
import type { CakupanDokumen, StatusAnalisis } from "@/generated/prisma/enums";
import { LABEL_BAGIAN, URUTAN_BAGIAN } from "@/lib/kriteria";
import RiwayatSerupa from "@/components/analisis/RiwayatSerupa";
import {
  LABEL_KOMPONEN,
  cekDuplikasi,
  cekFormulaJudul,
  tentukanPeminatan,
  type HasilDuplikasi,
  type PeminatanAcuan,
} from "@/lib/rubrik-prodi";
import { prisma } from "@/server/db/client";
import {
  LABEL_JENIS_ALASAN,
  LABEL_SINKRON,
  tentukanRekomendasiAkhir,
} from "@/lib/rekomendasi-akhir";
import { ambilPengaturanAktif, ambilPeminatanAktif, hitungChecklistSyarat, type ChecklistSyarat as DataChecklist } from "@/server/syarat";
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
      versiKe: true,
      versiDiajukanPada: true,
      riwayatVersi: { orderBy: { versiKe: "desc" } },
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

function AksiPengajuan({ id, p, peran, maks }: { id: string; p: Pengajuan; peran: Peran; maks: number }) {
  const keputusan = p.keputusan?.keputusan ?? null;
  return (
    <div className="flex flex-wrap gap-2">
      {bolehUnggahRevisi(keputusan, p.versiKe, maks) && punyaIzin(peran, "pengajuan:buat") && (
        <Dialog
          judul={`Unggah revisi (pengajuan ke-${p.versiKe + 1})`}
          label="Unggah revisi"
          tampilan="utama"
          ikon={<Upload className="size-4" aria-hidden="true" />}
        >
          <FormUnggahRevisi id={id} judul={p.judul} versiBerikut={p.versiKe + 1} catatanKaprodi={p.keputusan?.catatan ?? null} />
        </Dialog>
      )}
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
      {punyaIzin(peran, "pengajuan:ubah") && bolehDiubah(keputusan) && (
        <Dialog judul="Ubah data pengajuan" label="Ubah data" tampilan="tombol">
          <FormUbahPengajuan id={id} nama={p.namaMahasiswa} nim={p.nim} pembimbing={p.pembimbing} judul={p.judul} />
        </Dialog>
      )}
      {!bolehDiubah(keputusan) && (
        <span className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-neutral-100 px-3 text-[13px] text-neutral-700">
          <Lock className="size-4" aria-hidden="true" />
          Sudah disetujui, data dikunci
        </span>
      )}
      {punyaIzin(peran, "pengajuan:hapus") && bolehDihapus(p) && (
        <TombolHapus
          aksi={hapusPengajuan}
          data={{ id, kembali: "1" }}
          tampilan="tombol"
          label="Hapus"
          judul="Hapus pengajuan ini?"
          pesan={
            <>
              Pengajuan <strong>{p.namaMahasiswa}</strong> beserta file PDF, skor, dan keputusannya akan dihapus permanen.
            </>
          }
        />
      )}
    </div>
  );
}

function InfoPengajuan({ p }: { p: Pengajuan }) {
  const status = STATUS_ANALISIS[p.statusAnalisis];
  const info = [
    { label: "Mahasiswa", nilai: `${p.namaMahasiswa} · ${p.nim}` },
    { label: "Calon pembimbing", nilai: p.pembimbing ?? "—" },
    p.versiKe > 1
      ? { label: `Pengajuan ke-${p.versiKe} diunggah`, nilai: formatTanggal.format(p.versiDiajukanPada) }
      : { label: "Diajukan", nilai: formatTanggal.format(p.dibuatPada) },
  ];

  return (
    <header className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${status.className}`}>
            {status.label}
          </span>
          {p.versiKe > 1 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-1 text-xs font-semibold text-violet-800">
              <History className="size-3.5" aria-hidden="true" />
              Pengajuan ke-{p.versiKe} · {labelVersi(p.versiKe)}
            </span>
          )}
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

function HasilRingkas({ p, peminatan, duplikasi }: { p: Pengajuan; peminatan: PeminatanAcuan[]; duplikasi: HasilDuplikasi[] }) {
  const keputusan = KEPUTUSAN[p.keputusan?.keputusan ?? "MENUNGGU"];
  const formula = cekFormulaJudul(p.judul, peminatan);
  const adaLatarBelakang = p.bagianDokumen.some((b) => b.kode === "LATAR_BELAKANG");
  const akhir =
    p.rekomendasi !== null
      ? tentukanRekomendasiAkhir({ sinkron: p.rekomendasi, adaLatarBelakang, formula, duplikasi })
      : null;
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
              <span className="text-xs text-neutral-600">Rekomendasi akhir</span>
              <StatusBadge status={akhir.status} />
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
              <span className="text-xs font-semibold text-neutral-700">Alasan rekomendasi</span>
              <ul className="flex flex-col gap-1.5">
                {akhir.alasan.map((a) => (
                  <li
                    key={a.jenis}
                    className={`rounded-lg px-3 py-2 text-xs leading-relaxed ${
                      a.berat === "DITOLAK" ? "bg-red-50 text-red-900" : "bg-amber-50 text-amber-900"
                    }`}
                  >
                    <span className="font-semibold">{LABEL_JENIS_ALASAN[a.jenis]}: </span>
                    {a.teks}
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
        {URUTAN_BAGIAN.map((kode) => {
          const label = LABEL_BAGIAN[kode];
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
      <Kartu judul="Sinkron judul–isi per subbab Bab 1">
        <p className="rounded-lg border border-dashed border-neutral-300 px-4 py-6 text-center text-sm text-neutral-600">
          {pesan}
        </p>
      </Kartu>
    );
  }

  return (
    <Kartu judul="Sinkron judul–isi per subbab Bab 1">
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
  return (
    <Kartu judul="Syarat akademik">
      <div className="flex flex-col gap-1">
        <p className={`text-sm font-semibold ${checklist.lengkap ? "text-green-800" : "text-red-800"}`}>
          {checklist.lengkap ? "Semua syarat terpenuhi" : "Syarat belum lengkap"}
        </p>
        <p className="text-xs text-neutral-600">
          Periode {tahunAjaran} {semester === "GANJIL" ? "Ganjil" : "Genap"}
          {checklist.adaDataAkademik ? "" : " · Nomor BP tidak ada di data impor, isi manual."}
        </p>
      </div>
      <ChecklistSyarat pengajuanId={id} butir={checklist.butir} bolehUbah={bolehUbah} />
    </Kartu>
  );
}

function KartuRiwayat({ duplikasi, jumlahRepository, jumlahPengajuanLain }: { duplikasi: HasilDuplikasi[]; jumlahRepository: number; jumlahPengajuanLain: number }) {
  return (
    <section
      className={`flex flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-5 sm:p-6 ${
        duplikasi.some((d) => d.identik) ? "ring-2 ring-red-200" : ""
      }`}
    >
      <h2 className="text-[15px] font-semibold text-neutral-900">Riwayat penelitian serupa</h2>
      <p className="text-[13px] leading-relaxed text-neutral-600">
        Judul dibandingkan dengan{" "}
        <Link href="/judul-terdahulu" className="font-medium text-brand underline">
          {jumlahRepository} judul terdahulu
        </Link>{" "}
        di repository prodi dan {jumlahPengajuanLain} pengajuan lain,
        diurutkan dari yang paling mirip.
      </p>
      <RiwayatSerupa daftar={duplikasi} jumlahRepository={jumlahRepository} />
    </section>
  );
}

function KartuRubrikProdi({ p, peminatan, duplikasi }: { p: Pengajuan; peminatan: PeminatanAcuan[]; duplikasi: HasilDuplikasi[] }) {
  const latarBelakang = p.bagianDokumen.find((b) => b.kode === "LATAR_BELAKANG")?.isi ?? null;
  const formula = cekFormulaJudul(p.judul, peminatan);
  const hasilPeminatan = tentukanPeminatan(p.judul, latarBelakang, peminatan);

  return (
    <Kartu judul="Rubrik prodi">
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
    </Kartu>
  );
}

function KartuKeputusan({
  id,
  p,
  syaratLengkap,
  bolehMemutuskan,
}: {
  id: string;
  p: Pengajuan;
  syaratLengkap: boolean;
  bolehMemutuskan: boolean;
}) {
  if (p.statusAnalisis !== "SELESAI") return null;

  if (!bolehMemutuskan) {
    const k = KEPUTUSAN[p.keputusan?.keputusan ?? "MENUNGGU"];
    return (
      <Kartu judul="Keputusan Kaprodi">
        <p className={`text-sm ${k.className}`}>{k.label}</p>
        {p.keputusan?.catatan && <p className="text-[13px] leading-relaxed text-neutral-700">{p.keputusan.catatan}</p>}
        <p className="text-xs text-neutral-600">Keputusan resmi hanya dapat ditetapkan oleh akun Kaprodi.</p>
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
        syaratLengkap={syaratLengkap}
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
  const [checklist, peminatan, pembanding, jumlahRepository, pengaturan] = await Promise.all([
    hitungChecklistSyarat(id),
    ambilPeminatanAktif(),
    ambilJudulPembanding(id),
    prisma.judulTerdahulu.count(),
    ambilPengaturanAktif(),
  ]);
  const maks = pengaturan?.maksPengajuan ?? MAKS_PENGAJUAN_DEFAULT;
  // Pembanding duplikasi tidak memuat pengajuan ini sendiri maupun versi lamanya (arsip
  // versi ada di tabel terpisah), jadi judul revisi tidak dianggap duplikat dirinya sendiri.
  const duplikasi = cekDuplikasi(p.judul, pembanding, peminatan);
  const identik = duplikasi.find((d) => d.identik);
  const versi: ItemVersi[] = [
    {
      versiKe: p.versiKe,
      saatIni: true,
      judul: p.judul,
      namaFile: p.namaFile,
      diajukanPada: p.versiDiajukanPada,
      skorTotal: p.skorTotal,
      rekomendasi: p.rekomendasi,
      skorKriteria: p.skorKriteria,
      keputusan: p.keputusan?.keputusan ?? "MENUNGGU",
      catatan: p.keputusan?.catatan ?? null,
      diputuskanPada: p.keputusan?.diputuskanPada ?? null,
      diputuskanOleh: p.keputusan?.diputuskanOleh?.nama ?? null,
    },
    ...p.riwayatVersi.map((v): ItemVersi => ({
      versiKe: v.versiKe,
      saatIni: false,
      judul: v.judul,
      namaFile: v.namaFile,
      diajukanPada: v.diajukanPada,
      skorTotal: v.skorTotal,
      rekomendasi: v.rekomendasi,
      skorKriteria: bacaSkorArsip(v.skorKriteria),
      keputusan: v.keputusan ?? "MENUNGGU",
      catatan: v.catatan,
      diputuskanPada: v.diputuskanPada,
      diputuskanOleh: v.diputuskanOlehNama,
    })),
  ];
  const menungguRevisi = p.keputusan?.keputusan === "REVISI" && p.versiKe < maks;
  const batasTercapai = p.keputusan?.keputusan === "REVISI" && p.versiKe >= maks;

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-4">
        <Breadcrumbs item={[{ label: "Daftar Pengajuan", href: "/pengajuan" }, { label: p.namaMahasiswa }]} />
        <InfoPengajuan p={p} />
        <AksiPengajuan id={id} p={p} peran={pengguna.peran} maks={maks} />
      </div>
      {identik && (
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <span className="font-semibold">Judul ini sudah pernah diteliti.</span> {identik.judul} ({identik.asal}).
          </span>
        </p>
      )}
      {menungguRevisi && (
        <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <History className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <span className="font-semibold">Menunggu revisi dari mahasiswa.</span> Setelah mahasiswa menyerahkan perbaikan,
            klik <strong>Unggah revisi</strong>. Pengajuan ini tetap sama, dan versi sekarang masuk ke Riwayat pengajuan.
          </span>
        </p>
      )}
      {batasTercapai && (
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <span className="font-semibold">Batas {maks} kali pengajuan sudah tercapai.</span> Revisi tidak dapat diunggah lagi.
            Tetapkan keputusan akhir (Disetujui atau Ditolak) untuk pengajuan ini.
          </span>
        </p>
      )}
      {(p.statusAnalisis === "MENUNGGU" || p.statusAnalisis === "DIPROSES") && <MuatUlangOtomatis />}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          {versi.length > 1 && <RiwayatVersi versi={versi} />}
          <KartuRiwayat
            duplikasi={duplikasi}
            jumlahRepository={jumlahRepository}
            jumlahPengajuanLain={pembanding.length - jumlahRepository}
          />
          <KartuRubrikProdi p={p} peminatan={peminatan} duplikasi={duplikasi} />
          <SkorKriteria p={p} />
        </div>
        <div className="flex flex-col gap-6">
          <HasilRingkas p={p} peminatan={peminatan} duplikasi={duplikasi} />
          <KartuSyarat id={id} checklist={checklist} bolehUbah={punyaIzin(pengguna.peran, "syarat:koreksi")} />
          <KartuKeputusan
            id={id}
            p={p}
            syaratLengkap={checklist.lengkap}
            bolehMemutuskan={punyaIzin(pengguna.peran, "keputusan:tetapkan")}
          />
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
    <Suspense fallback={<KerangkaDetail />}>
      <DetailPengajuan params={params} />
    </Suspense>
  );
}
